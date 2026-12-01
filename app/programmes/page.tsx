"use client";

import { useState } from "react";
import Link from "next/link";
import Gate from "@/components/Gate";
import { catalog } from "@/lib/seed";

function ProgramsContent() {
  const [open, setOpen] = useState<string | null>(catalog.programs[0].id);

  return (
    <>
      <div className="page-head">
        <h1>Programmes</h1>
        <p>Des parcours courts et organisés pour progresser sans y penser. Un jour, une séance.</p>
      </div>
      <div className="grid grid-2">
        {catalog.programs.map((program) => (
          <div className="card" key={program.id}>
            <div className="row spread">
              <div className="row gap">
                <span className="item-icon">{program.icon}</span>
                <div><h3 style={{ margin: 0 }}>{program.title}</h3><p className="muted small">{program.duration} · {program.goal}</p></div>
              </div>
              <span className="pill">{program.days.length} jours</span>
            </div>
            <p className="muted">{program.description}</p>
            <button className="btn ghost small" onClick={() => setOpen(open === program.id ? null : program.id)}>
              {open === program.id ? "Masquer les séances" : "Voir les séances"}
            </button>
            {open === program.id && (
              <div className="day-list">
                {program.days.map((day) => (
                  <div className="day" key={day.day}>
                    <span className="num">J{day.day}</span>
                    <div><strong>{day.title}</strong><p className="muted small">{day.task}</p></div>
                    <Link className="btn small" style={{ marginLeft: "auto" }} href={`/entrainement?exercise=${day.mode === "lecture" ? "lecture-1" : day.mode === "quiz" ? "quiz-1" : day.mode === "mot-du-jour" ? "mot-jour" : "libre-1"}`}>Faire</Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

export default function ProgrammesPage() {
  return <Gate><ProgramsContent /></Gate>;
}
