# AufBauWerk Scan

Einfache Web-App zum Scannen und Versenden von Dokumenten über Multifunktionsdrucker und ähnliche Geräte.

## ✨ Features

- 📄 Upload und Versand von PDF-Dokumenten
- 🔍 Optionale OCR-Verarbeitung (über einen externen Dienst)
- 🎯 Hierarchische Zielauswahl
- 🔐 TOTP-basierte Authentifizierung
- 🧑‍💼 User- und Mailadressenabfrage über Microsoft Entra
- ⚡ Reaktive UI (ohne Framework)
- 📱 Optimiert für kleine Displays (Bootstrap)

## 🚀 Setup

1. Entra-Anwendung für Web-Backends einrichten.
   - Die Entra-Anwendung wird vom Backend verwendet, um Userinformationen (Anzeigename, E-Mail-Adresse, Abteilung) abzurufen.
2. Optional: OCR-Dienst einrichten
3. Dateien auf einem Webserver mit aktueller PHP-Version hosten und die Einstellungen anpassen:
   - `./js/settings.mjs` nach [Beispiel](#Clientkonfiguration) anlegen und zumindest `OCR_ENDPOINT` setzen.
   - `./classes/AufBauWerk/Scan/Settings.php` nach [Beispiel](#Serverkonfiguration) anlegen und alle `ENTRA_*`-Felder gemäß der in Punkt 1 erstellten Entra-Anwendung setzen. Anschließend `buildRoot` nach Belieben implementieren.

## 🛠️ Entwicklung

Änderungen am Quellcode können direkt vorgenommen werden; ein Build-Schritt ist nicht erforderlich.
[Deno](https://deno.com/) und [phpstan](https://phpstan.org/) sollten für Type-Checking installiert sein.

## 📜 Clientkonfiguration

Das folgende Code-Snippet kann als Basis für die eigene `./js/settings.mjs` verwendet werden:

```javascript
export const OCR_ENDPOINT = "https://ocr.example.com/pdf";
export const PROGRESS_TIMEOUT = 30000;
export const TITLE = "Scan";
export const TOKEN_LIFETIME_FACTOR = 0.75;
```

## 🗄️ Serverkonfiguration

Das folgende Code-Snippet kann als Basis für die eigene `./classes/AufBauWerk/Scan/Settings.php` verwendet werden:

```php
namespace AufBauWerk\Scan;

class Settings
{
    public const int ACCESS_TOKEN_LIFETIME = 60 * 60;
    public const string ENTRA_CLIENT_ID = '12345678-90ab-cdef-1234-567890abcdef';
    public const string ENTRA_CLIENT_SECRET = 'generated_by_entra';
    public const string ENTRA_TENANT_ID = '12345678-90ab-cdef-1234-567890abcdef';
    public const string ENTRA_USER_CACHE_FILE = '/var/cache/users.json';
    public const int ENTRA_USER_CACHE_LIFETIME = 60 * 60 * 24;
    public const string ERROR_LOG_FILE = '/var/log/exceptions.log';
    public const string MAIL_FROM_NAME = 'Scan';
    public const string MAIL_MESSAGE = "Dies ist eine automatisch generierte Nachricht.";
    public const string MAIL_SUBJECT = 'Eingescanntes Dokument';
    public const int TOTP_ALLOWED_SKEW = 2;
    public static function buildRoot(): TargetContainer
    {
        $root = new TargetContainer('Ziele');
        $reusableBillingKey = new TotpKey(id: 'billing', binary: \hex2bin('1234567890ABCDEF1234567890ABCDEF12345678'));
        $root
            ->getChildContainerByName('Abgesichert', allowCreate: true)
            ->addChildren(
                new Target(
                    id: 'secure:billing',
                    from: 'secure@outgoing.example.com',
                    to: 'billing-intern@example.com',
                    name: 'Rechnungen',
                    ocr: true,
                    totpKey: $reusableBillingKey,
                )
            );
        $root
            ->getChildContainerByName('Entra', allowCreate: true)
            ->addChildren(...\array_map(fn($user) => new Target(
                id: 'entra:' . $user->id,
                from: 'no-reply@example.com',
                to: $user->mail,
                name: $user->displayName,
                headers: ['X-MY-SECRET-HEADER' => 'Though shall pass!'],
            ), EntraUser::getAll()));
        return $root;
    }
}
```

## 🔒 Zugangskontrolle

Das primäre Einsatzgebiet sind offen zugängliche MFP-Geräte, daher sollte eine `./.htaccess`-Datei erstellt werden, in der die IPs berechtigter Geräte eingetragen werden.
Nachfolgend eine Beispieldatei:

```apache
<RequireAny>
  Require ip 0.0.0.0/0
</RequireAny>

RewriteEngine on

RewriteCond %{HTTPS} off
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

Header set Cache-Control "no-cache, must-revalidate"
Header set Content-Security-Policy "default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://ocr.example.com; frame-src 'self' blob:;"
```

Da PDFs über `blob:`-URLs in einem `iframe` angezeigt werden, ist für den integrierten PDF-Viewer die Ausnahme `'unsafe-inline'` im `style-src` notwendig.
