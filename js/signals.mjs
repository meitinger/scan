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

/**
 * `Symbol` for marking signals.
 */
export const SIGNAL = Symbol();

/**
 * Set of all writable signals.
 */
const signals = /** @type {Set<WritableSignal<unknown>>} */ (new Set());

/**
 * Checks whether the given value is a `Signal`.
 * @template T
 * @param {ValueOrSignal<T>} value
 * @returns {value is Signal<T>}
 */
export function isSignal(value) {
  return (
    typeof value === "object" &&
    value !== null &&
    SIGNAL in value &&
    value[SIGNAL] === true
  );
}

/**
 * Combines multiple signals into one.
 * @template {readonly any[]} T
 * @param {{ [K in keyof T]: Signal<T[K]> }} states
 * @returns {Signal<T>}
 */
export function combine(...states) {
  const getValues =
    () => /** @type {T} */ (Object.freeze(states.map((state) => state.value)));
  let isConnected = false;
  let currentValue = getValues();
  const listeners = /** @type {Set<(value: T) => void>} */ (new Set());
  const upstreamListeners = states.map(
    (_, index) => (/** @type {unknown} */ value) => {
      if (!isConnected) {
        throw new Error("not connected");
      }
      if (!Object.is(currentValue[index], value)) {
        currentValue = /** @type {T} */ (Object.freeze(
          [
            ...currentValue.slice(0, index),
            value,
            ...currentValue.slice(index + 1),
          ],
        ));
        listeners.forEach((callback) => callback(currentValue));
      }
    },
  );
  return Object.freeze({
    [SIGNAL]: true,
    get value() {
      if (!isConnected) {
        currentValue = getValues();
      }
      return currentValue;
    },
    addListener(callback) {
      listeners.add(callback);
      if (!isConnected) {
        states.forEach((state, index) =>
          state.addListener(upstreamListeners[index])
        );
        currentValue = getValues();
        isConnected = true;
      }
    },
    removeListener(callback) {
      listeners.delete(callback);
      if (listeners.size === 0 && isConnected) {
        states.forEach((state, index) =>
          state.removeListener(upstreamListeners[index])
        );
        isConnected = false;
      }
    },
  });
}

/**
 * Converts a signal into another by value transformation.
 * @template T
 * @template U
 * @param {Signal<T>} state
 * @param {(value: T) => U} converter
 * @returns {Signal<U>}
 */
export function compute(state, converter) {
  let isConnected = false;
  let currentValue = /** @type {U} */ (converter(state.value));
  const listeners = /** @type {Set<(value: U) => void>} */ (new Set());
  const upstreamListener = (/** @type {T} */ value) => {
    const convertedValue = converter(value);
    if (!Object.is(currentValue, convertedValue)) {
      currentValue = convertedValue;
      listeners.forEach((callback) => callback(currentValue));
    }
  };
  return Object.freeze({
    [SIGNAL]: true,
    get value() {
      if (!isConnected) {
        currentValue = converter(state.value);
      }
      return currentValue;
    },
    addListener(callback) {
      listeners.add(callback);
      if (!isConnected) {
        state.addListener(upstreamListener);
        currentValue = converter(state.value);
        isConnected = true;
      }
    },
    removeListener(callback) {
      listeners.delete(callback);
      if (listeners.size === 0 && isConnected) {
        state.removeListener(upstreamListener);
        isConnected = false;
      }
    },
  });
}

/**
 * Marks a writeable signal as read-only.
 * @template T
 * @param {WritableSignal<T>} signal
 * @returns {Signal<T>}
 */
export function readonly(signal) {
  return {
    [SIGNAL]: true,
    get value() {
      return signal.value;
    },
    addListener(callback) {
      signal.addListener(callback);
    },
    removeListener(callback) {
      signal.removeListener(callback);
    },
  };
}

/**
 * Resets all signals.
 * @returns {void}
 */
export function resetAll() {
  signals.forEach((signal) => signal.reset());
}

/**
 * Builds a new writable signal.
 * @template T
 * @param {T} initialValue
 * @returns {WritableSignal<T>}
 */
export function signal(initialValue) {
  let currentValue = initialValue;
  const listeners = /** @type {Set<(value: T) => void>} */ (new Set());
  const set = (/** @type {T} */ value) => {
    if (currentValue !== value) {
      currentValue = value;
      listeners.forEach((callback) => callback(value));
    }
  };
  const signal = /** @type {WritableSignal<T>} */ (Object.freeze({
    [SIGNAL]: true,
    get value() {
      return currentValue;
    },
    set,
    reset() {
      set(initialValue);
    },
    addListener(callback) {
      listeners.add(callback);
    },
    removeListener(callback) {
      listeners.delete(callback);
    },
  }));
  signals.add(signal);
  return signal;
}
