"use client";

import { useEffect, useState } from "react";

type Rule = { label: string; value: string; source: string | null };
type System = { id: string; rules: Rule[] };
type Group = { label: string; systems: System[] };

export function Board() {
  const [groups, setGroups] = useState<Group[]>([]);

  useEffect(() => {
    const load = () => {
      void fetch("/api/catalog")
        .then((response) => response.json())
        .then((data: { groups?: Group[] }) => setGroups(data.groups ?? []));
    };
    load();
    window.addEventListener("kestrel-inbox", load);
    return () => window.removeEventListener("kestrel-inbox", load);
  }, []);

  return (
    <section className="board">
      <h2>Current rules</h2>
      <p>These are the rules to follow on 30 Nov 2026. Each system has two. You do not need to open the JSON file.</p>
      {groups.map((group) => (
        <div className="group" key={group.label}>
          <h3>{group.label}</h3>
          {group.systems.map((system) => (
            <div className="system" key={system.id}>
              <strong>{system.id}</strong>
              {system.rules.map((rule) => (
                <p key={rule.label}>
                  {rule.label}: {rule.value}
                </p>
              ))}
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}
