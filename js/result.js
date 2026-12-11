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

import { promptAuth, targetWithToken } from "./auth.js";
import { $, gotoSection, resetButton, section } from "./common.js";
import {
  lastSendError,
  scanDocument,
  scannedDocument,
  scannedDocumentMissing,
  sendDocument,
} from "./document.js";
import { AbortError } from "./progress.js";
import { combine, compute } from "./signals.js";
import { result as strings } from "./strings.js";
import { target } from "./target.js";

/**
 * The UI for `Section` `"result"`.
 * @returns {HTMLElement}
 */
export function buildResultUI() {
  return $("div", {
    className: "vw-100 vh-100",
    hidden: compute(section, (section) => section !== "result"),
  }, [
    $("div", {
      className:
        "w-100 h-100 container d-flex flex-column justify-content-center gap-3",
    }, [
      $(
        "div",
        {
          className: `alert text-center`,
          role: "status",
          classList: {
            "alert-success": compute(lastSendError, (ex) => ex === null),
            "alert-warning": compute(
              lastSendError,
              (ex) => ex instanceof AbortError,
            ),
            "alert-danger": compute(
              lastSendError,
              (ex) => ex !== null && !(ex instanceof AbortError),
            ),
          },
          textContent: compute(
            lastSendError,
            (lastSendError) =>
              lastSendError === null
                ? strings.documentSent
                : lastSendError instanceof AbortError
                ? strings.sendDocumentCancelled
                : strings.sendDocumentFailed,
          ),
        },
      ),
      $(
        "button",
        {
          className: "btn btn-primary btn-sm",
          hidden: compute(target, (target) => target === null),
          onclick: compute(
            combine(lastSendError, scannedDocument, targetWithToken),
            ([lastSendError, scannedDocument, { target, token }]) =>
              target === null ? null : () => {
                if (target.totp !== null && token === null) {
                  if (lastSendError === null) {
                    scanDocument(promptAuth);
                  } else {
                    promptAuth();
                  }
                } else {
                  if (lastSendError === null || scannedDocument === null) {
                    scanDocument((document) =>
                      sendDocument(document, target, token)
                    );
                  } else {
                    sendDocument(scannedDocument, target, token);
                  }
                }
              },
          ),
          textContent: compute(
            combine(lastSendError, target),
            ([lastSendError, target]) =>
              (lastSendError === null
                ? strings.sendAdditionalDocument
                : strings.retrySendDocument)(target?.name ?? ""),
          ),
        },
      ),
      $("button", {
        className: "btn btn-secondary btn-sm",
        hidden: scannedDocumentMissing,
        onclick: () => gotoSection("target"),
      }, [strings.sendToDifferentTarget]),
      $("button", {
        className: "btn btn-secondary btn-sm",
        onclick: () => gotoSection("document"),
      }, [strings.gotoDocument]),
      resetButton(),
    ]),
  ]);
}
