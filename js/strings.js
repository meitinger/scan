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

export const LOCALE = "de";

/**
 * Formats the given reason or error into a string.
 * @param {unknown} reason
 * @returns {string}
 */
function reasonToString(reason) {
  return reason instanceof Error
    ? (reason.stack ?? (reason.name + ": " + reason.message))
    : typeof reason === "string"
    ? reason
    : reason instanceof String
    ? reason.valueOf()
    : reason === null || reason === undefined
    ? "Unbekannter Fehler."
    : typeof reason === "object"
    ? `Unbekanntes Fehler-Object. (${reason.constructor?.name ?? "?"})`
    : `Unbekannter Fehlertyp. (${typeof reason})`;
}

export const auth = Object.freeze({
  accessTokenExpired: "Das Token ist bereits abgelaufen.",
  changeTarget: "Ziel ändern",
  invalidAccessToken: "Das Token ist ungültig.",
  invalidTotp: "Das eingegebene TOTP ist ungültig.",
  loginAction: "TOTP bestätigen",
  promptForTotp: (/** @type {string} */ target) =>
    `Bitte geben Sie das 6-stellige TOTP für ${target} aus dem Authenticator ein:`,
  send: "Senden",
  title: "Authentifizierung",
});

export const common = Object.freeze({
  reset: "Zurücksetzen",
  responseFailed: (/** @type {Response} */ response) =>
    `Anfrage an "${response.url}" fehlgeschlagen: ${response.status}: ${response.statusText}`,
  unhandledError: (/** @type {unknown} */ reason) =>
    `Es ist ein unbehandeltes Problem aufgetreten:\n\n${
      reasonToString(reason)
    }\n\nVersuchen Sie es später erneut, oder erstellen Sie ein Ticket mit der obigen Meldung.`,
});

export const document = Object.freeze({
  nothingScanned: "Es wurde kein Dokument gescanned.",
  ocrAction: "OCR durchführen",
  ocrCancelledConfirmContinue:
    "Die OCR wurde abgebrochen.\nSoll das Dokument ohne OCR gesendet werden?",
  ocrFailedConfirmContinue: (/** @type {unknown} */ reason) =>
    `Die OCR ist fehlgeschlagen:\n\n${
      reasonToString(reason)
    }\n\nSoll das Senden dennoch fortgesetzt werden?`,
  preview: "Vorschau",
  rescan: "Erneut Scannen",
  scan: "Scannen",
  selectTarget: "Ziel wählen",
  sendAction: "Dokument senden",
  sendNotConfirmed: "Der Server hat das Senden nicht bestätigt.",
  title: "Dokument",
});

export const progress = Object.freeze({
  abort: "Abbrechen",
  actionAborted: (/** @type {string} */ action) =>
    `${action} wurde abgebrochen.`,
  abortPending: "Der Vorgang wird abgebrochen...",
  alreadyCompleted: "Die Operation ist bereits abgeschlossen.",
  alreadyInProgress: "Eine Operation läuft bereits.",
  confirmWait: "Der Vorgang dauert länger, wollen Sie warten?",
  wait: "Warten",
});

export const result = Object.freeze({
  documentSent: "Dokument wurde erfolgreich gesendet.",
  retrySendDocument: (/** @type {string} */ target) =>
    `Dokument an ${target} erneut senden`,
  sendAdditionalDocument: (/** @type {string} */ target) =>
    `Weiteres Dokument an ${target} senden`,
  sendDocumentCancelled: "Sendevorgang wurde abgebrochen.",
  sendDocumentFailed: "Dokument konnte nicht gesendet werden.",
  sendToDifferentTarget: "Dokument an ein anderes Ziel schicken",
  gotoDocument: "Dokument ansehen",
});

export const target = Object.freeze({
  changeDocument: "Dokument ändern",
  fetchAction: "Zielliste abrufen",
  login: "Anmelden",
  send: "Senden",
  title: "Ziel",
});
