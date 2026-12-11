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

class Request
{
    /**
     * @param array<mixed> $source
     */
    private static function getString(array $source, string $name, string $description): string
    {
        $value = $source[$name] ?? null;
        if ($value === null || $value === '') {
            Response::badRequest("{$description} '{$name}' fehlt");
        }
        if (!\is_string($value)) {
            Response::badRequest("{$description} '{$name}' ist ungültig");
        }
        return $value;
    }

    /**
     * Returns code 405 and exits if a different method was requested.
     * @param string $method
     * @return void
     */
    public static function ensureMethodIs(string $method): void
    {
        if ($_SERVER['REQUEST_METHOD'] !== $method) {
            Response::methodNotAllowed(allow: $method);
        }
    }

    /**
     * Gets the value of a required header.
     * @param string $name The name of the header.
     * @return string The non-empty value. Returns 400 if the header is missing or invalid.
     */
    public static function getHeader(string $name): string
    {
        return self::getString($_SERVER, 'HTTP_' . \str_replace('-', '_', $name), 'Header');
    }

    /**
     * Retrieves the request input data.
     * @throws \RuntimeException If the request input could not be read.
     * @return string The non-empty binary data of the request input. Returns 400 otherwise.
     */
    public static function getInput(): string
    {
        $input = \file_get_contents('php://input');
        if ($input === false) {
            throw new \RuntimeException('failed to read php://input');
        }
        if ($input === '') {
            Response::badRequest('Upload ist leer');
        }
        // NOTE: Upload size should be limited using php.ini.
        return $input;
    }

    /**
     * Gets the value of a required query parameter.
     * @param string $name The name of the parameter.
     * @return string The non-empty value. Returns 400 if the parameter is missing or invalid.
     */
    public static function getQueryParam(string $name): string
    {
        return self::getString($_GET, $name, 'Parameter');
    }
}
