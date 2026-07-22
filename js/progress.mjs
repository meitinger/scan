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

import { $ } from "./common.mjs";
import { PROGRESS_TIMEOUT } from "./settings.mjs";
import { compute, signal } from "./signals.mjs";
import { progress as strings } from "./strings.mjs";

/**
 * The currently running `Progress`, writable.
 * @type {WritableSignal<Progress?>}
 */
const progress = signal(null);

/**
 * `Signal` that indicates whether there is an action.
 */
export const actionPending = compute(progress, (progress) => progress !== null);

/**
 * Indicates that the user aborted an operation.
 */
export class AbortError extends Error {
  /**
   * @readonly
   * @type {string}
   */
  #action;

  /**
   * @param {string} action
   */
  constructor(action) {
    super(strings.actionAborted(action));
    this.#action = action;
  }

  /**
   * The short name of the aborted operation.
   * @returns {string}
   */
  get action() {
    return this.#action;
  }
}

/**
 * Performs the given action and updates the UI.
 * @template T
 * @param {string} action
 * @param {(signal: AbortSignal) => Promise<T>} callback
 * @returns {Promise<T>}
 */
export async function performAction(action, callback) {
  if (progress.value !== null) {
    throw new Error(strings.alreadyInProgress);
  }
  const controller = new AbortController();
  let completed = false;
  let aborted = false;
  let askWait = false;
  /** @type {NodeJS.Timeout|undefined} */ let timeout = undefined;
  const update = () => {
    if (completed) {
      throw new Error(strings.alreadyCompleted);
    }
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      askWait = true;
      update();
    }, PROGRESS_TIMEOUT);
    progress.set(Object.freeze({
      abort,
      aborted,
      action,
      askWait,
      confirmWait,
    }));
  };
  const abort = () => {
    if (completed || aborted) {
      return;
    }
    controller.abort();
    aborted = true;
    update();
  };
  const confirmWait = () => {
    askWait = false;
    update();
  };
  update();
  try {
    return await callback(controller.signal);
  } catch (ex) {
    if (!aborted || ex instanceof AbortError) throw ex;
    console.warn(ex); // log it, but don't propagate if the action was aborted
    throw new AbortError(action);
  } finally {
    completed = true;
    clearTimeout(timeout);
    progress.set(null);
  }
}

/**
 * The UI for progress.
 * @returns {HTMLElement}
 */
export function buildProgressUI() {
  return $("div", {
    className: "vw-100 vh-100",
    hidden: compute(progress, (progress) => progress === null),
  }, [
    $("div", {
      className: "w-100 h-100 d-flex justify-content-center align-items-center",
    }, [
      $("div", { className: "text-center" }, [
        $("div", {
          className: "spinner-border",
          role: "status",
        }),
        $("div", {
          className: "mt-3",
        }, compute(progress, (progress) => [progress?.action ?? ""])),
        $("div", {
          className: "mt-3",
          hidden: compute(
            progress,
            (progress) => progress === null || !progress.aborted,
          ),
        }, [strings.abortPending]),
        $("div", {
          className: "mt-3",
          hidden: compute(
            progress,
            (progress) =>
              progress === null || !progress.askWait || progress.aborted,
          ),
        }, [
          $("div", { className: "mt-3" }, [strings.confirmWait]),
          $("div", { className: "container mt-3" }, [
            $("div", { className: "row" }, [
              $("div", { className: "col text-end" }, [
                $("button", {
                  type: "button",
                  className: "btn btn-primary btn-sm",
                  onclick: () => progress.value?.confirmWait(),
                }, [strings.wait]),
              ]),
              $("div", { className: "col text-start" }, [
                $("button", {
                  type: "button",
                  className: "btn btn-danger btn-sm",
                  onclick: () => progress.value?.abort(),
                }, [strings.abort]),
              ]),
            ]),
          ]),
        ]),
      ]),
    ]),
  ]);
}
