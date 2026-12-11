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

class Error
{
    private static function handleError(int $level, string $message, string $filename, int $line): bool
    {
        if ((\error_reporting() & $level) === 0) {
            return false;
        }
        $exception = new \ErrorException($message, 0, $level, $filename, $line);
        switch ($level) {
            case \E_NOTICE:
            case \E_USER_NOTICE:
            case \E_DEPRECATED:
            case \E_USER_DEPRECATED:
                self::logException($exception);
                return true;
            default:
                throw $exception;
        }
    }

    private static function handleException(\Throwable $ex): void
    {
        self::logException($ex);
        @\http_response_code(500);
    }

    public static function installHandler(): void
    {
        \error_reporting(\E_ALL);
        \set_exception_handler(self::handleException(...));
        \set_error_handler(self::handleError(...));
    }

    public static function logException(\Throwable $ex): void
    {
        $time = @\gmdate('Y-m-d H:i:s');
        $level_str = $ex instanceof \ErrorException
            ? match ($ex->getSeverity()) {
                \E_COMPILE_ERROR => 'E_COMPILE_ERROR',
                \E_COMPILE_WARNING => 'E_COMPILE_WARNING',
                \E_CORE_ERROR => 'E_CORE_ERROR',
                \E_CORE_WARNING => 'E_CORE_WARNING',
                \E_DEPRECATED => 'E_DEPRECATED',
                \E_ERROR => 'E_ERROR',
                \E_NOTICE => 'E_NOTICE',
                \E_PARSE => 'E_PARSE',
                \E_RECOVERABLE_ERROR => 'E_RECOVERABLE_ERROR',
                \E_USER_DEPRECATED => 'E_USER_DEPRECATED',
                \E_USER_ERROR => 'E_USER_ERROR',
                \E_USER_NOTICE => 'E_USER_NOTICE',
                \E_USER_WARNING => 'E_USER_WARNING',
                \E_WARNING => 'E_WARNING',
                default => "E_LEVEL_{$ex->getSeverity()}",
            }
            : $ex::class;
        $message = \str_replace(
            ["\r", "\n"],
            ['\\r', '\\n'],
            $ex->getMessage(),
        );
        $line = "[$time][$level_str][{$ex->getFile()}:{$ex->getLine()}] {$message}\n";
        if (@\file_put_contents(Settings::ERROR_LOG_FILE, $line, flags: \FILE_APPEND | \LOCK_EX) === false) {
            @\error_log($line);
        }
    }
}
