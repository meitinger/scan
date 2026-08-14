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

import { SIGNAL } from "./signals.mjs";

type IfEquals<X, Y, A, B> = (<T>() => T extends X ? 1 : 2) extends
  (<T>() => T extends Y ? 1 : 2) ? A : B;

type ValidHtmlElementProperties<T extends HTMLElement> = keyof {
  [
    K in keyof T as string extends K ? never // no indices
      : number extends K ? never
      : symbol extends K ? never
      : "attributes" extends K ? never // no special properties
      : "classList" extends K ? never
      : "dataset" extends K ? never
      : "style" extends K ? never
      : IfEquals<
        { [P in K]: T[K] },
        { -readonly [P in K]: T[K] },
        // deno-lint-ignore no-explicit-any
        Extract<T[K], (...args: any[]) => any> extends never ? K // allow non-functions
          : (
            K extends `on${string}`
              // deno-lint-ignore no-explicit-any
              ? (Parameters<Extract<T[K], (...args: any[]) => any>> extends
                [infer A] ? (A extends Event ? K : never) // allow events
                : never) // no event-named functions with invalid params
              : never // no normal functions
          ),
        never // no readonly properties
      >
  ]: T[K];
};

declare global {
  /**
   * Changes each property into a `ValueOrSignal`.
   */
  type MakeReactive<T> = {
    [K in keyof T]: ValueOrSignal<T[K]>;
  };

  /**
   * Options for creating an element.
   */
  type HtmlPartial<T extends HTMLElement> =
    & Partial<
      Readonly<MakeReactive<Pick<T, ValidHtmlElementProperties<T>>>>
    >
    & Partial<
      Readonly<{
        attributes: Readonly<
          Record<string, string | Signal<string | undefined>>
        >;
        classList: Readonly<Record<string, true | Signal<boolean>>>;
      }>
    >;

  /**
   * Access token for a validated TOTP.
   */
  type AccessToken = Readonly<
    { token: string; expires: number; timeout: NodeJS.Timeout }
  >;

  /**
   * `Target` as returned from the API.
   */
  type DeserializedTarget = Readonly<
    {
      isContainer: false;
      id: string;
      name: string;
      ocr: boolean;
      totp: string | null;
    }
  >;

  /**
   * `TargetContainer` as returned from the API.
   */
  type DeserializedTargetContainer = Readonly<
    {
      isContainer: true;
      name: string;
      children: ReadonlyArray<DeserializedTargetContainer | DeserializedTarget>;
    }
  >;

  /**
   * `AccessToken` as returned from the API.
   */
  type DeserializedAccessToken = Readonly<{ token: string; expires: number }>;

  /**
   * Digits from 0 to 9.
   */
  type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

  /**
   * The current progress and action.
   */
  type Progress = Readonly<{
    abort(): void;
    aborted: boolean;
    action: string;
    askWait: boolean;
    confirmWait(): void;
  }>;

  /**
   * The currently scanned document.
   */
  type ScannedDocument = Readonly<{ file: File; ocr: boolean }>;

  /**
   * A send target.
   */
  type Target = DeserializedTarget & Readonly<{ parent: TargetContainer }>;

  /**
   * A collection of `Target` and `TargetContainer`.
   */
  type TargetContainer =
    & Omit<DeserializedTargetContainer, "children">
    & Readonly<
      {
        parent: TargetContainer | null;
        targetCount: number;
        targets: ReadonlyArray<Target>;
        containers: ReadonlyArray<TargetContainer>;
      }
    >;

  /**
   * The currently selected section.
   */
  type Section = "document" | "target" | "auth" | "result";

  /**
   * OK or cancel button in a card.
   */
  type CardButton =
    | Readonly<{
      title: ValueOrSignal<string>;
      disabled?: boolean;
      // deno-lint-ignore no-explicit-any
      action: Signal<(() => any) | null>;
    }>
    | Readonly<{
      title: ValueOrSignal<string>;
      disabled?: ValueOrSignal<boolean>;
      // deno-lint-ignore no-explicit-any
      action: () => any;
    }>;

  /**
   * Read-only watchable value.
   */
  type Signal<T> = Readonly<{
    [SIGNAL]: true;
    value: T;
    addListener(callback: (value: T) => void): void;
    removeListener(callback: (value: T) => void): void;
  }>;

  /**
   * Writable watchable value.
   */
  type WritableSignal<T> =
    & Signal<T>
    & Readonly<{ set(value: T): void; reset(): void }>;

  /**
   * Makes a value reactive.
   */
  type ValueOrSignal<T> = T | Signal<T>;
}

export {};
