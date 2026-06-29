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
     * Returns code 405 and exits if a different method was requested.
     * @param string $method
     * @return void
     */
    public static function ensureMethodIs(string $method): void
    {
        if ($_SERVER['REQUEST_METHOD'] !== $method) {
            Response::methodNotAllowed();
        }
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
        return $input;
    }

    /**
     * Gets the value of a required query parameter.
     * @param string $name The name of the parameter.
     * @return string The non-empty value. Returns 400 if the parameter is missing or invalid.
     */
    public static function getString(string $name): string
    {
        $value = $_GET[$name] ?? null;
        if ($value === null || $value === '') {
            Response::badRequest('Parameter "' . $name . '" fehlt');
        }
        if (!\is_string($value)) {
            Response::badRequest('Parameter "' . $name . '" ist ungültig');
        }
        return $value;
    }
}
