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

import { accessTokens, resetTotp, targetWithToken } from "./auth.mjs";
import {
  $,
  buildApiUrl,
  card,
  ensureResponseOk,
  gotoSection,
} from "./common.mjs";
import { scannedDocument, sendDocument } from "./document.mjs";
import { performAction } from "./progress.mjs";
import { combine, compute, signal } from "./signals.mjs";
import { LOCALE, target as strings } from "./strings.mjs";

/**
 * The currently selected `Target` or `TargetContainer`, writable.
 */
const targetOrContainer = signal(
  /** @type {Target | TargetContainer | null} */ (null),
);

/**
 * The currently selected `Target` or `null`.
 */
export const target = compute(
  targetOrContainer,
  (value) => value?.isContainer === false ? value : null,
);

/**
 * The currently selected `TargetContainer` or parent of the current `Target`.
 */
const targetContainer = compute(
  targetOrContainer,
  (value) => value === null ? null : value.isContainer ? value : value.parent,
);

/**
 * Builds the `TargetContainer` from server data.
 * @param {DeserializedTargetContainer} deserialized
 * @param {TargetContainer} [parent]
 * @returns {TargetContainer}
 */
function buildTargetContainer(deserialized, parent) {
  const targets = /** @type {Target[]} */ ([]);
  const containers = /** @type {TargetContainer[]} */ ([]);
  const obj = Object.freeze({
    parent: parent ?? null,
    isContainer: true,
    name: deserialized.name,
    get targetCount() {
      return targetCount;
    },
    targets: targets,
    containers: containers,
  });
  for (const child of deserialized.children) {
    if (child.isContainer) {
      containers.push(buildTargetContainer(child, obj));
    } else {
      targets.push(Object.freeze({ ...child, parent: obj }));
    }
  }
  const sorter = (
    /** @type {Target|TargetContainer} */ a,
    /** @type {Target|TargetContainer} */ b,
  ) => a.name.localeCompare(b.name, LOCALE, { numeric: true });
  targets.sort(sorter);
  containers.sort(sorter);
  const targetCount = targets.length + containers.reduce(
    (count, container) => count + container.targetCount,
    0,
  );
  return obj;
}

/**
 * Retrieves the list of targets.
 * @returns {Promise<TargetContainer>}
 */
export function fetchTargets() {
  return performAction(strings.fetchAction, async (signal) => {
    const response = await fetch(buildApiUrl("targets"), { signal });
    ensureResponseOk(response);
    const targets = buildTargetContainer(
      /** @type {DeserializedTargetContainer} */ (await response.json()),
    );
    targetOrContainer.set(targets);
    return targets;
  });
}

/**
 * The UI for `Section` `"target"`.
 *  @returns {HTMLElement}
 */
export function buildTargetUI() {
  return card("target", {
    title: strings.title,
    ok: {
      title: compute(
        targetWithToken,
        ({ target, token }) =>
          (target === null || target.totp === null || token !== null)
            ? strings.send
            : strings.login,
      ),
      action: compute(
        combine(scannedDocument, targetWithToken),
        ([document, { target, token }]) =>
          document === null || target === null ? null : async () => {
            if (target.totp === null) {
              await sendDocument(document, target);
              gotoSection("result");
            } else {
              if (token === null) {
                resetTotp();
                gotoSection("auth");
              } else {
                await sendDocument(document, target, token);
                gotoSection("result");
              }
            }
          },
      ),
    },
    cancel: {
      title: strings.changeDocument,
      action: () => gotoSection("document"),
    },
  }, [
    $("div", { className: "w-100 h-100 d-flex flex-column" }, [
      $("div", { className: "hstack align-items-start" }, [
        $("nav", { className: "fw-medium" }, [
          $(
            "ol",
            { className: "breadcrumb" },
            compute(targetContainer, (targetContainer) => {
              const elements = /** @type {HTMLElement[]} */ ([]);
              for (
                let container = targetContainer, isFirst = true;
                container !== null;
                isFirst = false, container = container.parent
              ) {
                elements.push(
                  $("li", {
                    className: `breadcrumb-item ${isFirst ? "active" : ""}`,
                  }, [
                    isFirst ? container.name : $("a", {
                      href: "#",
                      onclick: (e) => {
                        e.preventDefault();
                        targetOrContainer.set(container);
                      },
                    }, [container.name]),
                  ]),
                );
              }
              return elements.reverse();
            }),
          ),
        ]),
        $("div", { className: "ms-auto" }, [
          $("button", {
            className: "btn btn-light btn-sm",
            onclick: () => fetchTargets(),
            innerHTML:
              '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-arrow-clockwise" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M8 3a5 5 0 1 0 4.546 2.914.5.5 0 0 1 .908-.417A6 6 0 1 1 8 2z"/><path d="M8 4.466V.534a.25.25 0 0 1 .41-.192l2.36 1.966c.12.1.12.284 0 .384L8.41 4.658A.25.25 0 0 1 8 4.466"/></svg>',
          }),
        ]),
      ]),
      $("div", { className: "overflow-auto" }, [
        $(
          "div",
          {
            className: "list-group mb-3",
            hidden: compute(
              targetContainer,
              (targetContainer) =>
                0 === (targetContainer?.containers?.length ?? 0),
            ),
          },
          compute(
            targetContainer,
            (targetContainer) =>
              (targetContainer?.containers ?? []).map((container) =>
                $("button", {
                  type: "button",
                  className:
                    "list-group-item list-group-item-action list-group-item-secondary p-2 d-flex justify-content-between align-items-center",
                  onclick: () => targetOrContainer.set(container),
                }, [
                  container.name,
                  $("span", {
                    className: "badge text-bg-primary rounded-pill",
                  }, [container.targetCount.toString()]),
                ])
              ),
          ),
        ),
        $(
          "div",
          { className: "list-group" },
          compute(
            targetContainer,
            (targetContainer) =>
              (targetContainer?.targets ?? []).map((containerTarget) => {
                const totpId = containerTarget.totp;
                return $("button", {
                  type: "button",
                  className:
                    "list-group-item list-group-item-action list-group-item-primary py-1 px-2 d-flex justify-content-between align-items-center",
                  classList: {
                    "active": compute(
                      target,
                      (target) => target === containerTarget,
                    ),
                  },
                  onclick: () => targetOrContainer.set(containerTarget),
                }, [
                  containerTarget.name,
                  ...totpId === null ? [] : [$("span", {
                    innerHTML: compute(
                      accessTokens,
                      (accessTokens) =>
                        accessTokens.get(totpId) === undefined
                          ? '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-lock" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M8 0a4 4 0 0 1 4 4v2.05a2.5 2.5 0 0 1 2 2.45v5a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 2 13.5v-5a2.5 2.5 0 0 1 2-2.45V4a4 4 0 0 1 4-4M4.5 7A1.5 1.5 0 0 0 3 8.5v5A1.5 1.5 0 0 0 4.5 15h7a1.5 1.5 0 0 0 1.5-1.5v-5A1.5 1.5 0 0 0 11.5 7zM8 1a3 3 0 0 0-3 3v2h6V4a3 3 0 0 0-3-3"/></svg>'
                          : '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-unlock" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M12 0a4 4 0 0 1 4 4v2.5h-1V4a3 3 0 1 0-6 0v2h.5A2.5 2.5 0 0 1 12 8.5v5A2.5 2.5 0 0 1 9.5 16h-7A2.5 2.5 0 0 1 0 13.5v-5A2.5 2.5 0 0 1 2.5 6H8V4a4 4 0 0 1 4-4M2.5 7A1.5 1.5 0 0 0 1 8.5v5A1.5 1.5 0 0 0 2.5 15h7a1.5 1.5 0 0 0 1.5-1.5v-5A1.5 1.5 0 0 0 9.5 7z"/></svg>',
                    ),
                  })],
                ]);
              }),
          ),
        ),
      ]),
    ]),
  ]);
}
