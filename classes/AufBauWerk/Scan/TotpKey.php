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
 * Represents a TOTP key and provides access tokens.
 * Access tokens are session-based, not single-use, but have an expiration time.
 */
class TotpKey
{
    use LookupTrait;

    /**
     * Creates and registers a new TOTP key.
     * @param non-empty-string $id The unique ID of the TOTP key.
     * @param string $binary The binary key.
     * @throws \InvalidArgumentException If `$binary` is invalid.
     */
    public function __construct(public readonly string $id, private readonly string $binary)
    {
        if (\strlen($binary) !== 20) {
            throw new \InvalidArgumentException('binary must be 20 bytes');
        }
        self::register($id, $this);
    }

    /**
     * Generates an access token for this key.
     * @return object The access token `object`.
     */
    public function generateAccessToken(): object
    {
        $now = \time();
        $expires = $now + Settings::ACCESS_TOKEN_LIFETIME;
        $random = \bin2hex(\random_bytes(16));
        return (object) [
            'token' => \base64_encode(\json_encode([
                'id' => $this->id,
                'expires' => $expires,
                'random' => $random,
                'hash' => \hash_hmac('sha256', $this->id . ':' . $expires . ':' . $random, $this->binary)
            ], flags: \JSON_THROW_ON_ERROR)),
            'expires' => $expires * 1000
        ];
    }

    /**
     * Validates an access token.
     * @param string $accessToken The access token `string`.
     * @return bool `true` if the `$accessToken` is valid, `false` otherwise.
     */
    public function validateAccessToken(string $accessToken): bool
    {
        $decoded = @\base64_decode($accessToken, strict: true);
        if ($decoded === false) {
            return false;
        }
        $data = @\json_decode($decoded);
        if (!\is_object($data)) {
            return false;
        }
        $id = $data->id ?? null;
        $expires = $data->expires ?? null;
        $random = $data->random ?? null;
        $hash = $data->hash ?? null;
        return (
            $id === $this->id &&
            \is_int($expires) &&
            \time() < $expires &&
            \is_string($random) &&
            \preg_match('/^[0-9a-f]{32}$/i', $random) === 1 &&
            \is_string($hash) &&
            \hash_equals($hash, \hash_hmac('sha256', $id . ':' . $expires . ':' . $random, $this->binary))
        );
    }

    /**
     * Validates a TOTP input.
     * @param string $totp The six digit TOTP.
     * @return bool `true` if `$totp` matches this key and time, `false` otherwise.
     */
    public function validateTotp(string $totp): bool
    {
        if (\preg_match('/^[0-9]{6}$/', $totp) !== 1) {
            return false;
        }
        // RFC6238
        $count = \floor(\time() / 30);
        for ($skew = -Settings::TOTP_ALLOWED_SKEW; $skew <= Settings::TOTP_ALLOWED_SKEW; $skew++) {
            // RFC4226
            // step 1
            $hash = \hash_hmac('sha1', \pack('J', $count + $skew), $this->binary, true);

            // step 2
            $offset = \ord($hash[19]) & 0xf;
            $code = (\ord($hash[$offset]) & 0x7f) << 24
                | (\ord($hash[$offset + 1]) & 0xff) << 16
                | (\ord($hash[$offset + 2]) & 0xff) << 8
                | (\ord($hash[$offset + 3]) & 0xff);

            // step 3
            if ($totp === \sprintf('%06d', $code % 1000000)) {
                return true;
            }
        }
        return false;
    }
}
