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
 * Helper class for Entra-related Graph API calls.
 */
class Entra
{
    /** @var non-empty-string|null */
    private static ?string $tokenCache = null;

    /**
     * @return non-empty-string
     */
    private static function getAccessToken(): string
    {
        if (self::$tokenCache !== null) {
            return self::$tokenCache;
        }
        $response = self::httpRequest(
            method: 'POST',
            url: 'https://login.microsoftonline.com/' . \rawurlencode(Settings::ENTRA_TENANT_ID) . '/oauth2/v2.0/token',
            headers: [
                'Content-Type: application/x-www-form-urlencoded',
            ],
            body: \http_build_query([
                'grant_type' => 'client_credentials',
                'client_id' => Settings::ENTRA_CLIENT_ID,
                'client_secret' => Settings::ENTRA_CLIENT_SECRET,
                'scope' => 'https://graph.microsoft.com/.default',
            ])
        );
        $data = \json_decode($response, flags: \JSON_THROW_ON_ERROR);
        if (!\is_object($data)) {
            throw new \RuntimeException('Entra login response returned invalid data');
        }
        $accessToken = $data->access_token ?? null;
        if (!\is_string($accessToken) || $accessToken === '') {
            throw new \RuntimeException('Entra login response does not contain access token');
        }
        return self::$tokenCache = $accessToken;
    }

    /**
     * @param non-empty-string $method
     * @param array<int,string> $headers
     */
    private static function httpRequest(string $method, string $url, array $headers = [], ?string $body = null): string
    {
        $curl = \curl_init($url);
        if ($curl === false) {
            throw new \RuntimeException('failed to initialize cURL');
        }

        $options = [
            \CURLOPT_RETURNTRANSFER => true,
            \CURLOPT_FOLLOWLOCATION => false,
            \CURLOPT_CUSTOMREQUEST => $method,
            \CURLOPT_HTTPHEADER => $headers,
            \CURLOPT_TIMEOUT => 15,
            \CURLOPT_CONNECTTIMEOUT => 5,
        ];
        if ($body !== null) {
            $options[\CURLOPT_POSTFIELDS] = $body;
        }
        if (\curl_setopt_array($curl, $options) === false) {
            throw new \RuntimeException('failed to set cURL options');
        }

        $response = \curl_exec($curl);
        if ($response === false) {
            throw new \RuntimeException('HTTP ' . $method . ' request to ' . $url . ' failed: ' . \curl_error($curl) . ' (code ' . \curl_errno($curl) . ')');
        }
        \assert(\is_string($response));

        $status = (int) \curl_getinfo($curl, \CURLINFO_RESPONSE_CODE);
        if ($status < 200 || 300 <= $status) {
            throw new \RuntimeException('HTTP ' . $method . ' request to ' . $url . ' returned ' . $status);
        }

        return $response;
    }

    /**
     * Returns all known Entra users.
     * @return EntraUser[] An `array` of `EntraUser`.
     */
    public static function listUsers(): array
    {
        /** @var EntraUser[] */
        $users = [];
        /** @var ?\Throwable */
        $lastException = null;
        $url = 'https://graph.microsoft.com/v1.0/users?$select=id,displayName,mail,department&$filter=displayName%20ne%20null%20AND%20mail%20ne%20null&$count=true';
        while (true) {
            $response = self::httpRequest(
                method: 'GET',
                url: $url,
                headers: [
                    'Authorization: Bearer ' . self::getAccessToken(),
                    'Accept: application/json',
                    'ConsistencyLevel: eventual'
                ]
            );
            $data = \json_decode($response, flags: \JSON_THROW_ON_ERROR);
            if (!\is_object($data)) {
                throw new \RuntimeException('list Entra users returned invalid content');
            }
            $value = $data->value ?? null;
            if (!\is_array($value)) {
                throw new \RuntimeException('list Entra users returned an invalid value');
            }
            foreach ($value as $user) {
                try {
                    $users[] = EntraUser::fromJson($user);
                } catch (\Throwable $ex) {
                    // prevent duplicate entries
                    if ($lastException?->getMessage() !== $ex->getMessage()) {
                        Error::logException($ex);
                    }
                    $lastException = $ex;
                }
            }
            $nextLink = $data->{'@odata.nextLink'} ?? null;
            if ($nextLink === null || $nextLink === '') {
                break;
            }
            if (!\is_string($nextLink)) {
                throw new \RuntimeException('@odata.nextLink is not a string');
            }
            $url = $nextLink;
        }
        // NOTE: If no users could be retrieved, don't cache the negative result.
        //       If some users succeed, rather cache the successful ones than retry every time.
        if (\count($users) === 0 && $lastException !== null) {
            throw new \RuntimeException('list Entra users did not return any valid users');
        }
        return $users;
    }
}
