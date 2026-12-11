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
 * Describes a known Entra user.
 */
class EntraUser
{
    private static function isCacheValid(): bool
    {
        if (!\is_file(Settings::ENTRA_USER_CACHE_FILE)) {
            return false;
        }
        $mtime = \filemtime(Settings::ENTRA_USER_CACHE_FILE);
        if ($mtime === false) {
            throw new \RuntimeException('failed to retrieve Entra users cache file time');
        }
        $age = \time() - $mtime;
        return 0 <= $age && $age < Settings::ENTRA_USER_CACHE_LIFETIME;
    }

    /**
     * @return self[]
     */
    private static function readCache(): array
    {
        $json = \file_get_contents(Settings::ENTRA_USER_CACHE_FILE);
        if ($json === false) {
            throw new \RuntimeException('failed to read cache file');
        }
        $data = \json_decode($json, flags: \JSON_THROW_ON_ERROR);
        if (!\is_array($data)) {
            throw new \RuntimeException('Entra users cache file contains invalid content');
        }
        return \array_map(EntraUser::fromJson(...), $data);
    }

    /**
     * @param self[] $users
     */
    private static function writeCache(array $users): void
    {
        $json = \json_encode($users, flags: \JSON_THROW_ON_ERROR);
        $tmpFileName = \tempnam(\dirname(Settings::ENTRA_USER_CACHE_FILE), \basename(Settings::ENTRA_USER_CACHE_FILE));
        if ($tmpFileName === false) {
            throw new \RuntimeException('failed to create new Entra users cache file');
        }
        try {
            if (\file_put_contents(filename: $tmpFileName, data: $json, flags: LOCK_EX) === false) {
                throw new \RuntimeException('failed to write new Entra users cache file');
            }
            if (\rename(from: $tmpFileName, to: Settings::ENTRA_USER_CACHE_FILE) === false) {
                throw new \RuntimeException('failed to replace old Entra users cache file with new one');
            }
        } catch (\Throwable $ex) {
            @\unlink($tmpFileName);
            throw $ex;
        }
    }

    /**
     * Returns all known users and facilitates caching.
     * @return self[] An `array` of `EntraUser`.
     */
    public static function getAll(): array
    {
        // go for the cache first
        $triedCache = true;
        try {
            if ($triedCache = self::isCacheValid()) {
                return self::readCache();
            }
        } catch (\Throwable $ex) {
            Error::logException($ex);
        }

        try {
            // query Graph API and cache the results
            $users = Entra::listUsers();
            try {
                self::writeCache($users);
            } catch (\Throwable $ex) {
                Error::logException($ex);
            }
            return $users;
        } catch (\Throwable $ex) {
            // fallback to cache if not already tried or non-existent
            if ($triedCache || !@\is_file(Settings::ENTRA_USER_CACHE_FILE)) {
                throw $ex;
            }
            Error::logException($ex);
            return self::readCache();
        }
    }

    /**
     * Creates a new `EntraUser` object.
     * @param non-empty-string $id The user's unique ID.
     * @param non-empty-string $displayName The user's display name.
     * @param non-empty-string $mail The user's email address.
     * @param non-empty-string|null $department The user's department or `null` if the user doesn't belong to one.
     */
    public function __construct(public readonly string $id, public readonly string $displayName, public readonly string $mail, public readonly ?string $department) {}

    /**
     * Deserializes an `EntraUser` from JSON.
     * @param mixed $json The JSON data.
     * @throws \InvalidArgumentException If the `$json` data is invalid.
     * @return self
     */
    public static function fromJson(mixed $json): self
    {
        if (!\is_object($json)) {
            throw new \InvalidArgumentException('user JSON must be an object');
        }
        $id = $json->id ?? null;
        if (!\is_string($id) || $id === '') {
            throw new \InvalidArgumentException('id must be a non-empty string');
        }
        $displayName = $json->displayName ?? null;
        if (!\is_string($displayName) || $displayName === '') {
            throw new \InvalidArgumentException('displayName must be a non-empty string');
        }
        $mail = $json->mail ?? null;
        if (!\is_string($mail) || $mail === '') {
            throw new \InvalidArgumentException('mail must be a non-empty string');
        }
        $department = $json->department ?? null;
        if ($department !== null) {
            if (!\is_string($department)) {
                throw new \InvalidArgumentException('department must be a string');
            }
            if ($department === '') {
                $department = null;
            }
        }
        return new EntraUser(
            id: $id,
            displayName: $displayName,
            mail: $mail,
            department: $department,
        );
    }
}
