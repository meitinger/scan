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
 * A collection of `Target` and `TargetContainer`.
 */
class TargetContainer
{
    /** @var array<string,Target|TargetContainer> */
    private array $childrenByName = [];

    /** @var (Target|TargetContainer)[] */
    public array $children {
        get => \array_values($this->childrenByName);
    }

    public bool $isContainer {
        get => true;
    }

    /**
     * Creates a new `TargetContainer object.
     * @param non-empty-string $name The container's name.
     */
    public function __construct(public readonly string $name) {}

    /**
     * Adds `Target` or `TargetContainer` to this collection
     * @param Target|TargetContainer ...$children One or more `Target` or `TargetContainer`.
     * @throws \InvalidArgumentException If a child with the same name as one of the `$children` already exists.
     * @return TargetContainer This `TargetContainer`.
     */
    public function addChildren(Target|TargetContainer ...$children): self
    {
        foreach ($children as $child) {
            if (\array_key_exists($child->name, $this->childrenByName)) {
                throw new \InvalidArgumentException('child with name "' . $child->name . '" already exists');
            }
            $this->childrenByName[$child->name] = $child;
        }
        return $this;
    }

    /**
     * Gets or creates a child `TargetContainer`.
     * @param non-empty-string $name The name of the child `TargetContainer`.
     * @param bool $allowCreate Indicates whether the child `TargetContainer` can be created.
     * @throws \InvalidArgumentException If `$name` is empty, or `$allowCreate` is `false` and no child with the given `$name` exists, or the child is not a `TargetContainer`.
     * @return TargetContainer The existing or created child `TargetContainer`.
     */
    public function getChildContainerByName(string $name, bool $allowCreate = true): self
    {
        $child = $this->childrenByName[$name] ?? null;
        if ($child instanceof TargetContainer) {
            return $child;
        } elseif ($child !== null) {
            throw new \InvalidArgumentException('child with name "' . $name . '" is not a container');
        } else {
            if (!$allowCreate) {
                throw new \InvalidArgumentException('child container with name "' . $name . '" not found');
            }
            return $this->childrenByName[$name] = new TargetContainer($name);
        }
    }
}
