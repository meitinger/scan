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

class Response
{
    /**
     * Returns the given response code and exits.
     * @param int $responseCode The code to return.
     * @return never
     */
    private static function code(int $responseCode): never
    {
        \http_response_code($responseCode);
        exit($responseCode === 200 ? 0 : 1);
    }

    /**
     * Serializes and returns the given value and response code as JSON and exits.
     * @param mixed $value The value to return.
     * @param int $responseCode The response code to return.
     * @return never
     */
    private static function json(mixed $value, int $responseCode): never
    {
        $json = \json_encode($value, flags: \JSON_THROW_ON_ERROR);
        \http_response_code($responseCode);
        \header('Content-Type: application/json');
        echo $json;
        exit($responseCode === 200 ? 0 : 1);
    }

    /**
     * Returns code 400 and exits.
     * @param string $error The error `string` to return.
     * @return never
     */
    public static function badRequest(string $error): never
    {
        self::json(['error' => $error], 400);
    }

    /**
     * Returns code 403 and exits.
     * @return never
     */
    public static function forbidden(): never
    {
        self::code(403);
    }

    /**
     * Returns code 405 and exits.
     * @param string ...$allow All allowed methods.
     * @return never
     */
    public static function methodNotAllowed(string ...$allow): never
    {
        \header('Allow: ' . \implode(', ', $allow));
        self::code(405);
    }

    /**
     * Returns code 404 and exits.
     * @return never
     */
    public static function notFound(): never
    {
        self::code(404);
    }

    /**
     * Serializes and returns the given value or a generic success message as JSON and exits.
     * @param mixed $value The optional value to serialize as JSON.
     * @return never
     */
    public static function ok(mixed $value = null): never
    {
        self::json($value ?? ['success' => true], 200);
    }
}
