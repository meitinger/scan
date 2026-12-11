<?php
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

declare(strict_types=1);

namespace AufBauWerk\Scan;

/**
 * Specifies an email target.
 */
class Target
{
    use LookupTrait;

    public bool $isContainer {
        get => false;
    }

    public ?string $totp {
        get => $this->totpKey?->id;
    }

    /**
     * Creates and registers new `Target` object.
     * @param non-empty-string $id The target's unique ID.
     * @param non-empty-string $from The sender email address.
     * @param non-empty-string $to The destination email address.
     * @param non-empty-string $name The target's name.
     * @param boolean $ocr Specifies whether documents should be OCRd before sending.
     * @param TotpKey|null $totpKey An optional TOTP key that is required for sending.
     * @param array<non-empty-string,string>|null $headers Additional headers to be used in the MIME message.
     * @throws \InvalidArgumentException If another `Target` with the same `$id` was already created.
     */
    public function __construct(public readonly string $id, private readonly string $from, private readonly string $to, public readonly string $name, public readonly bool $ocr = false, private readonly ?TotpKey $totpKey = null, private readonly ?array $headers = null)
    {
        self::register($id, $this);
    }

    /**
     * Gets the associated `TotpKey`.
     * @return TotpKey|null The `TotpKey` or `null`.
     */
    public function getTotpKey(): ?TotpKey
    {
        return $this->totpKey;
    }

    /**
     * Sends an email with the given attachment.
     * @param string $attachment The attachment's binary data.
     * @param string $filename The attachment's file name.
     * @throws \RuntimeException If the email could not be sent.
     * @return void
     */
    public function send(string $attachment, string $filename): void
    {
        $mime = new \finfo(\FILEINFO_MIME_TYPE)->buffer($attachment);
        if ($mime === false) {
            $mime = 'application/octet-stream';
        }
        $contentDisposition = 'Content-Disposition: attachment; filename*=UTF-8\'\'';
        $maxFileNameLen = \intdiv(998 /* MIME line length */ - \strlen($contentDisposition), 3 /* worst rawurlencode */);
        if (!\mb_check_encoding($filename, encoding: 'UTF-8') || $maxFileNameLen < \strlen($filename)) {
            // for invalid or too long file names, still try to salvage the extension
            $dot = \strrpos($filename, '.');
            $extension = $dot === false ? '' : \substr($filename, $dot + 1);
            $extension = \preg_replace('/[^a-zA-Z0-9_-]/', '', $extension);
            if ($extension === null || $extension === '') {
                $extension = 'bin';
            } else {
                $extension = \substr($extension, 0, 32);
            }
            $contentDisposition = 'Content-Disposition: attachment; filename="attachment.' . $extension . '"';
        } else {
            // we remove illegal OS characters from the name (heuristic, same length)
            $filename = \str_replace(['<', '>', ':', '"', '/', '\\', '|', '?', '*', "\n", "\r", "\t", "\v", "\0"], '_', $filename);
            $contentDisposition .= \rawurlencode($filename);
        }
        $boundary = '----=_' . \uniqid(more_entropy: true);
        $eol = "\r\n";
        $result = \mail(
            to: $this->to,
            subject: Settings::MAIL_SUBJECT,
            additional_headers: [
                'From' => '"' . Settings::MAIL_FROM_NAME . '" <' . $this->from . '>',
                'MIME-Version' => '1.0',
                'Content-Type' => 'multipart/mixed; boundary="' . $boundary . '"',
                ...($this->headers ?? [])
            ],
            message: '--' . $boundary . $eol
                . 'Content-Type: text/plain; charset=utf-8' . $eol
                . 'Content-Transfer-Encoding: base64' . $eol
                . $eol
                . \chunk_split(\base64_encode(Settings::MAIL_MESSAGE), separator: $eol)
                . '--' . $boundary . $eol
                . 'Content-Type: ' . $mime . $eol
                . $contentDisposition . $eol
                . 'Content-Transfer-Encoding: base64' . $eol
                . $eol
                . \chunk_split(\base64_encode($attachment), separator: $eol)
                . '--' . $boundary . '--',
            additional_params: '-f' . $this->from,
        );
        if (!$result) {
            throw new \RuntimeException('sending mail failed');
        }
    }
}
