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
import { scannedDocument, sendDocument } from "./document.js";
import { performAction } from "./progress.js";
import { TOKEN_LIFETIME_FACTOR } from "./settings.js";
import { combine, compute, readonly, signal } from "./signals.js";
import { auth as strings } from "./strings.js";
import { target } from "./target.js";

/**
 * The currently retrieved set of `AccessToken`, writable.
 * @type {WritableSignal<ReadonlyMap<string, AccessToken>>}
 */
const accessTokensInternal = signal(new Map());

/**
 * The currently retrieved set of `AccessToken`.
 */
export const accessTokens = readonly(accessTokensInternal);

/**
 * The currently entered TOTP.
 * @type {WritableSignal<ReadonlyArray<Digit>>}
 */
const totp = signal([]);

/**
 * The currently selected `Target` together with the matching token.
 */
export const targetWithToken = compute(
  combine(target, accessTokens),
  ([target, accessTokens]) =>
    Object.freeze({
      target,
      token: target === null || target.totp === null
        ? null
        : (accessTokens.get(target.totp)?.token ?? null),
    }),
);

/**
 * Gets an access token for the given TOTP.
 * @param {string} id
 * @param {string} totp
 * @returns {Promise<AccessToken?>}
 */
export function login(id, totp) {
  return performAction(strings.loginAction, async (signal) => {
    const response = await fetch(
      buildApiUrl("login", { id }),
      { method: "QUERY", headers: { "X-TOTP": totp }, signal },
    );
    if (response.status === 403) {
      return null;
    }
    ensureResponseOk(response);
    /** @type {DeserializedAccessToken} */ const rawToken = await response
      .json();
    if (
      typeof rawToken.token !== "string" ||
      typeof rawToken.expires !== "number"
    ) {
      throw new TypeError(strings.invalidAccessToken);
    }
    const now = Date.now();
    if (rawToken.expires <= now) {
      throw new RangeError(strings.accessTokenExpired);
    }
    const clonedAccessTokens = new Map(accessTokens.value);
    clearTimeout(clonedAccessTokens.get(id)?.timeout);
    const accessToken = Object.freeze({
      ...rawToken,
      timeout: setTimeout(() => {
        const currentAccessTokens = accessTokens.value;
        if (currentAccessTokens.get(id) === accessToken) {
          const clonedAccessTokens = new Map(currentAccessTokens);
          clonedAccessTokens.delete(id);
          accessTokensInternal.set(Object.freeze(clonedAccessTokens));
        }
      }, (rawToken.expires - now) * TOKEN_LIFETIME_FACTOR),
    });
    clonedAccessTokens.set(id, accessToken);
    accessTokensInternal.set(Object.freeze(clonedAccessTokens));
    return accessToken;
  });
}

/**
 * The UI for `Section` `"auth"`.
 * @returns {HTMLElement}
 */
export function buildAuthUI() {
  return card("auth", {
    title: strings.title,
    ok: {
      title: strings.send,
      action: compute(
        combine(scannedDocument, target, totp),
        ([scannedDocument, target, totp]) => {
          if (
            scannedDocument === null || target === null || totp.length !== 6
          ) {
            return null;
          }
          const totpId = target.totp;
          return totpId === null ? null : async () => {
            const accessToken = await login(totpId, totp.join(""));
            if (accessToken === null) {
              alert(strings.invalidTotp);
              promptAuth();
            } else {
              sendDocument(scannedDocument, target, accessToken.token);
            }
          };
        },
      ),
    },
    cancel: {
      title: strings.changeTarget,
      action: () => gotoSection("target"),
    },
  }, [
    $(
      "div",
      { className: "mb-1" },
      compute(target, (target) => [strings.promptForTotp(target?.name ?? "")]),
    ),
    $(
      "div",
      { className: "d-flex justify-content-center" },
      Array.from({ length: 6 }, (_, index) =>
        $("div", {
          className: compute(totp, (totp) => {
            const color = totp.length <= index ? "secondary" : "success";
            return `totp-digit d-flex justify-content-center align-items-center m-2 rounded border border-${color} bg-${color}-subtle`;
          }),
        }, [
          $("span", undefined, compute(totp, (totp) => [totp[index] ?? ""])),
        ])),
    ),
    $(
      "div",
      { className: "container mt-1" },
      /** @satisfies {(Digit|"C"|"⌫")[][]} */ ([
        ["7", "8", "9"],
        ["4", "5", "6"],
        ["1", "2", "3"],
        ["⌫", "0", "C"],
      ]).map(
        (row) =>
          $(
            "div",
            { className: "row g-0 justify-content-center" },
            row.map((col) =>
              $("div", { className: "col-auto" }, [
                $("button", {
                  className: `totp-digit-button btn btn-${
                    col === "C" ? "danger" : col === "⌫" ? "warning" : "light"
                  } btn-sm`,
                  disabled: compute(totp, (totp) =>
                    (col === "C" || col === "⌫")
                      ? (totp.length === 0)
                      : (6 <= totp.length)),
                  innerHTML: col !== "⌫"
                    ? col
                    : '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-backspace" viewBox="0 0 16 16"><path d="M5.83 5.146a.5.5 0 0 0 0 .708L7.975 8l-2.147 2.146a.5.5 0 0 0 .707.708l2.147-2.147 2.146 2.147a.5.5 0 0 0 .707-.708L9.39 8l2.146-2.146a.5.5 0 0 0-.707-.708L8.683 7.293 6.536 5.146a.5.5 0 0 0-.707 0z"/><path d="M13.683 1a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7.08a2 2 0 0 1-1.519-.698L.241 8.65a1 1 0 0 1 0-1.302L5.084 1.7A2 2 0 0 1 6.603 1zm-7.08 1a1 1 0 0 0-.76.35L1 8l4.844 5.65a1 1 0 0 0 .759.35h7.08a1 1 0 0 0 1-1V3a1 1 0 0 0-1-1z"/></svg>',
                  onclick: col === "C"
                    ? () => totp.reset()
                    : col === "⌫"
                    ? () =>
                      totp.set(Object.freeze(totp.value.slice(0, -1)))
                    : () => totp.set(Object.freeze(totp.value.concat(col))),
                }),
              ])
            ),
          ),
      ),
    ),
  ]);
}

/**
 * Resets the TOTP input and shows the authentication dialog.
 * @returns {void}
 */
export function promptAuth() {
  totp.reset();
  gotoSection("auth");
}
