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

import { targetWithToken } from "./auth.mjs";
import { $, gotoSection, resetButton, section } from "./common.mjs";
import {
  scanDocument,
  scannedDocumentMissing,
  sendDocument,
} from "./document.mjs";
import { compute } from "./signals.mjs";
import { result as strings } from "./strings.mjs";
import { target } from "./target.mjs";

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
        "button",
        {
          className: "btn btn-primary btn-sm",
          hidden: compute(target, (target) => target === null),
          onclick: compute(
            targetWithToken,
            ({ target, token }) =>
              target === null ? null : () => {
                if (target.totp !== null && token === null) {
                  gotoSection("auth");
                } else {
                  scanDocument((document) =>
                    sendDocument(document, target, token)
                  );
                }
              },
          ),
        },
        compute(
          target,
          (target) => [strings.sendAdditionalDocument(target?.name ?? "")],
        ),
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
