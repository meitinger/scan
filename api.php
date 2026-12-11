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

spl_autoload_register(function (string $class_name) {
    require __DIR__ . '/classes/' . str_replace('\\', '/', $class_name) . '.php';
});

use AufBauWerk\Scan\Error;
use AufBauWerk\Scan\Request;
use AufBauWerk\Scan\Response;
use AufBauWerk\Scan\Settings;
use AufBauWerk\Scan\Target;
use AufBauWerk\Scan\TotpKey;

Error::installHandler();
$root = Settings::buildRoot();
switch (Request::getQueryParam('action')) {
    case 'login': {
            Request::ensureMethodIs('QUERY');
            $totpKey = TotpKey::fromRequest();
            if (!$totpKey->validateTotp(Request::getHeader('X-TOTP'))) {
                return Response::forbidden();
            }
            return Response::ok($totpKey->generateAccessToken());
        }
    case 'send': {
            Request::ensureMethodIs('POST');
            $target = Target::fromRequest();
            if ($target->getTotpKey()?->validateAccessToken(Request::getHeader('X-TOKEN')) === false) {
                return Response::forbidden();
            }
            $target->send(attachment: Request::getInput(), filename: Request::getQueryParam('filename'));
            return Response::ok();
        }
    case 'targets': {
            Request::ensureMethodIs('GET');
            return Response::ok($root);
        }
    default:
        return Response::badRequest('unknown action');
}
