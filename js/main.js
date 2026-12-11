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

import { buildAuthUI } from "./auth.js";
import { registerErrorHandlers } from "./common.js";
import { buildDocumentUI } from "./document.js";
import { buildProgressUI } from "./progress.js";
import { buildResultUI } from "./result.js";
import { TITLE } from "./settings.js";
import { LOCALE } from "./strings.js";
import { buildTargetUI, fetchTargets } from "./target.js";

registerErrorHandlers();
document.documentElement.lang = LOCALE;
document.title = TITLE;
document.body.append(
  buildProgressUI(),
  buildDocumentUI(),
  buildTargetUI(),
  buildAuthUI(),
  buildResultUI(),
);
fetchTargets();
