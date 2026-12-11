/*
 * AufBauWerk Scan
 * Copyright (C) 2026  Manuel Meitinger
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */

import {
  $,
  buildApiUrl,
  card,
  ensureResponseOk,
  gotoSection,
} from "./common.js";
import { AbortError, performAction } from "./progress.js";
import { OCR_ENDPOINT } from "./settings.js";
import { compute, readonly, signal } from "./signals.js";
import { document as strings } from "./strings.js";

/**
 * The error that occurred while sending, writable.
 * @type {WritableSignal<Error?>}
 */
const lastSendErrorInternal = signal(null);

/**
 * The currently scanned document, writable.
 * @type {WritableSignal<ScannedDocument?>}
 */
const scannedDocumentInternal = signal(null);

/**
 * The error that occurred while sending.
 */
export const lastSendError = readonly(lastSendErrorInternal);

/**
 * The currently scanned document.
 */
export const scannedDocument = readonly(scannedDocumentInternal);

/**
 * Signal that indicates whether a document has been scanned.
 */
export const hasScannedDocument = compute(
  scannedDocument,
  (scannedDocument) => scannedDocument !== null,
);

/**
 * Signal that indicates whether a document has not been scanned yet.
 */
export const scannedDocumentMissing = compute(
  scannedDocument,
  (scannedDocument) => scannedDocument === null,
);

/**
 * Performs OCR on the given document.
 * @param {File} inputFile
 * @returns {Promise<File>}
 */
function ocrFile(inputFile) {
  return performAction(strings.ocrAction, async (signal) => {
    const response = await fetch(
      OCR_ENDPOINT,
      { method: "POST", body: inputFile, signal },
    );
    ensureResponseOk(response);
    const outputFile = new File([await response.blob()], inputFile.name, {
      type: "application/pdf",
    });
    if (inputFile === scannedDocumentInternal.value?.file) {
      scannedDocumentInternal.set(
        Object.freeze({ file: outputFile, ocr: true }),
      );
    }
    return outputFile;
  });
}

/**
 * Scans a document (opens the select file dialog).
 * @param {(document: ScannedDocument) => any} [callback]
 * @returns {void}
 */
export function scanDocument(callback) {
  // bizhub doesn't support oncancel
  const input = $("input", {
    type: "file",
    accept: "application/pdf,.pdf",
    hidden: true,
    onchange: async () => {
      const file = input.files?.item(0) ?? null;
      if (file === null) {
        throw new Error(strings.nothingScanned);
      }
      const document = Object.freeze({
        file: new File([await file.arrayBuffer()], file.name, {
          type: file.type,
        }),
        ocr: false,
      });
      scannedDocumentInternal.set(document);
      callback?.(document);
    },
  });
  input.click();
}

/**
 * Sends the given document, performing OCR if necessary.
 * @param {ScannedDocument} document
 * @param {Target} target
 * @param {string?} [token]
 * @returns {Promise<void>}
 */
export async function sendDocument(document, target, token) {
  try {
    let file = document.file;
    if (!document.ocr && target.ocr) {
      try {
        file = await ocrFile(document.file);
      } catch (ex) {
        if (
          !confirm(
            ex instanceof AbortError
              ? strings.ocrCancelledConfirmContinue
              : strings.ocrFailedConfirmContinue(ex),
          )
        ) {
          throw new AbortError(strings.ocrAction);
        }
      }
    }
    await performAction(strings.sendAction, async (signal) => {
      const response = await fetch(
        buildApiUrl("send", {
          id: target.id,
          filename: file.name,
        }),
        {
          method: "POST",
          headers: { "X-TOKEN": token ?? "" },
          body: file,
          signal,
        },
      );
      ensureResponseOk(response);
      const result = await response.json();
      if (!("success" in result) || result.success !== true) {
        throw new Error(strings.sendNotConfirmed);
      }
    });
    lastSendErrorInternal.set(null);
  } catch (error) {
    lastSendErrorInternal.set(
      error instanceof Error ? error : new Error(String(error)),
    );
    throw error;
  } finally {
    gotoSection("result");
  }
}

/**
 * The last created document URL.
 * @type {string?}
 */
let scannedDocumentSrc = null;

/**
 * The UI for `Section` `"document"`.
 * @returns {HTMLElement}
 */
export function buildDocumentUI() {
  return card(
    "document",
    {
      title: strings.title,
      ok: {
        title: strings.selectTarget,
        disabled: scannedDocumentMissing,
        action: () => gotoSection("target"),
      },
      cancel: {
        title: strings.rescan,
        disabled: scannedDocumentMissing,
        action: () => scanDocument(),
      },
      body: {
        classList: {
          "p-0": hasScannedDocument,
        },
      },
    },
    compute(scannedDocument, (scannedDocument) => {
      if (scannedDocumentSrc !== null) {
        URL.revokeObjectURL(scannedDocumentSrc);
        scannedDocumentSrc = null;
      }
      if (scannedDocument === null) {
        return [$("div", {
          className:
            "w-100 h-100 d-flex justify-content-center align-items-center",
        }, [
          $("button", {
            className: "btn btn-primary btn-lg",
            type: "button",
            onclick: () => scanDocument(),
          }, [strings.scan]),
        ])];
      } else {
        scannedDocumentSrc = URL.createObjectURL(scannedDocument.file);
        return [$("iframe", {
          className: "w-100 h-100",
          title: strings.preview,
          src: scannedDocumentSrc,
        })];
      }
    }),
  );
}
