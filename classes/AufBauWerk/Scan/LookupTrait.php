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

trait LookupTrait
{
    /** @var array<non-empty-string,self> */
    private static array $instanceById = [];

    /**
     * Registers an instance with a given id.
     * @param non-empty-string $id The identifier of the instance.
     * @param self $instance The instance `object`.
     * @throws \InvalidArgumentException If another instance with the given `$id` has already been registered.
     * @return void
     */
    private static function register(string $id, self $instance): void
    {
        if (\array_key_exists($id, self::$instanceById)) {
            throw new \InvalidArgumentException(self::class . ' with ID "' . $id . '" already exists');
        }
        self::$instanceById[$id] = $instance;
    }

    /**
     * Retrieves a registered object with the id specified in the request.
     * @return self The object with the given id, return `404` otherwise.
     */
    public static function fromRequest(): self
    {
        return self::$instanceById[Request::getQueryParam('id')] ?? Response::notFound();
    }
}
