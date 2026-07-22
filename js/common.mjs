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

import { AbortError, actionPending } from "./progress.mjs";
import { combine, compute, isSignal, resetAll, signal } from "./signals.mjs";
import { common as strings } from "./strings.mjs";
import { fetchTargets } from "./target.mjs";

/**
 * The currently selected `Section`, writable.
 * @type {WritableSignal<Section>}
 */
const sectionInternal = signal("document");

/**
 * `Signal` that indicates the current `Section` or `null` if there is an action pending.
 */
export const section = compute(
  combine(actionPending, sectionInternal),
  ([actionPending, section]) => actionPending ? null : section,
);

/**
 * Creates a new `HTMLElement`, assigns properties and appends children.
 * @template {keyof HTMLElementTagNameMap} TTagName
 * @param {TTagName} tagName
 * @param {HtmlPartial<HTMLElementTagNameMap[TTagName]>} [options]
 * @param {ValueOrSignal<ReadonlyArray<string | Node>>} [children]
 * @returns {HTMLElementTagNameMap[TTagName]}
 */
export function $(tagName, options, children) {
  const element = document.createElement(tagName);
  const elementRef = new WeakRef(element);
  const register = /** @template T */ (
    /** @type {Signal<T>} */ signal,
    /** @type {(element: HTMLElementTagNameMap[TTagName], value: T) => void} */ callback,
  ) => {
    const listener = (/** @type {T} */ value) => {
      const element = elementRef.deref();
      if (element === undefined || !element.isConnected) {
        signal.removeListener(listener);
      } else {
        callback(element, value);
      }
    };
    signal.addListener(listener);
    callback(element, signal.value);
  };
  if (options !== undefined) {
    const { attributes, classList, ...other } = options;
    for (const [name, value] of Object.entries(attributes ?? {})) {
      if (isSignal(value)) {
        register(value, (element, value) => {
          if (value === undefined) {
            element.removeAttribute(name);
          } else {
            element.setAttribute(name, value);
          }
        });
      } else {
        element.setAttribute(name, value);
      }
    }
    for (const [name, isSet] of Object.entries(classList ?? {})) {
      if (isSignal(isSet)) {
        register(isSet, (element, isSet) => {
          if (isSet) {
            element.classList.add(name);
          } else {
            element.classList.remove(name);
          }
        });
      } else {
        element.classList.add(name);
      }
    }
    for (const [name, value] of Object.entries(other)) {
      if (isSignal(value)) {
        register(value, (element, value) =>
          // @ts-expect-error due to Object.entries
          element[name] = value);
      } else {
        // @ts-expect-error due to Object.entries
        element[name] = value;
      }
    }
  }
  if (children !== undefined) {
    if (isSignal(children)) {
      register(
        children,
        (element, children) => element.replaceChildren(...children),
      );
    } else {
      element.append(...children);
    }
  }
  return element;
}

/**
 * Builds the URL to invoke the given action.
 * @param {"login"|"send"|"targets"} action
 * @param {Readonly<Record<string, string>>} [params]
 * @returns {string}
 */
export function buildApiUrl(action, params) {
  return `/api.php?${new URLSearchParams({ ...params, action })}`;
}

/**
 * Creates a new card, a dialog-like element.
 * @param {Section} forSection
 * @param {Readonly<{title: string, ok: CardButton, cancel: CardButton, body?: HtmlPartial<HTMLDivElement>}>} options
 * @param {ValueOrSignal<ReadonlyArray<string | Node>>} [children]
 * @returns {HTMLDivElement}
 */
export function card(forSection, options, children) {
  return $("div", {
    className: "card vw-100 vh-100",
    hidden: compute(section, (section) => section !== forSection),
  }, [
    $("div", {
      className: "card-header",
      innerText: options.title,
    }),
    $("div", {
      ...options.body,
      classList: {
        ...options.body?.classList,
        "card-body": true,
        "overflow-hidden": true,
      },
    }, children),
    $("div", { className: `card-footer hstack` }, [
      resetButton(),
      ...[
        { def: options.ok, type: "primary", ms: "auto" },
        { def: options.cancel, type: "secondary", ms: "2" },
      ].map((btn) =>
        $("button", {
          className: `btn btn-${btn.type} btn-sm ms-${btn.ms}`,
          type: "button",
          textContent: btn.def.title,
          disabled: isSignal(btn.def.action)
            ? compute(btn.def.action, (action) => action === null)
            : btn.def.disabled,
          onclick: btn.def.action,
        })
      ),
    ]),
  ]);
}

/**
 * Throws an error if the given `Response` failed.
 * @param {Response} response
 * @returns {void}
 */
export function ensureResponseOk(response) {
  if (!response.ok) {
    throw new Error(strings.responseFailed(response));
  }
}

/**
 * Goes to the specified section.
 * @param {Section} section
 * @returns {void}
 */
export function gotoSection(section) {
  sectionInternal.set(section);
}

/**
 * Shows an integrated alert box.
 * @param {unknown} reason
 * @returns {void}
 */
function handleError(reason) {
  if (reason instanceof AbortError) {
    console.warn(reason);
  } else {
    console.error(reason);
    alert(strings.unhandledError(reason));
  }
}

/**
 * Adds event listeners for unexpected errors.
 */
export function registerErrorHandlers() {
  self.addEventListener(
    "unhandledrejection",
    (e) => {
      e.preventDefault();
      handleError(e.reason);
    },
  );
  self.addEventListener(
    "error",
    (e) => {
      e.preventDefault();
      handleError(e.error ?? e.message);
    },
  );
}

/**
 * Builds a button that resets everything.
 * @returns {HTMLButtonElement}
 */
export function resetButton() {
  return $("button", {
    className: "btn btn-danger btn-sm",
    type: "button",
    onclick: () => {
      resetAll();
      fetchTargets();
    },
  }, [strings.reset]);
}
