"use client";

import { useState } from "react";
import Link from "next/link";
import Gate from "@/components/Gate";
import { catalog } from "@/lib/seed";

function ExercisesContent() {
  const [filter, setFilter] = useState("");
  const themes = catalog.themes.filter((t) => !filter || t.title.toLowerCase().includes(filter.toLowerCase()));

  return (
    <>
      <div className="page-head">
        <h1>Exercices & thèmes</h1>
        <p>24 familles de sujets, des lectures, des quiz et des défis courts pour varier votre pratique.</p>
      </div>

      <div className="card">
        <div className="row spread wrap gap">
          <h3 style={{ margin: 0 }}>Bibliothèque de thèmes</h3>
          <input className="input" style={{ maxWidth: 260 }} placeholder="Rechercher un thème…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </div>
        <div className="grid grid-4" style={{ marginTop: 16 }}>
          {themes.map((theme) => (
            <Link className="item" key={theme.id} href={`/entrainement?exercise=libre-1`} onClick={() => {
              if (typeof window !== "undefined") sessionStorage.setItem("kairos-theme", theme.id);
            }}>
              <span className="item-icon">{theme.icon}</span>
              <div><h3>{theme.title}</h3><p className="small">{theme.prompts[0]}</p></div>
            </Link>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h3>Exercices rapides</h3>
        <div className="grid grid-3" style={{ marginTop: 14 }}>
          {catalog.exercises.map((exercise) => (
            <div className="item" key={exercise.id}>
              <span className="item-icon">{exercise.icon}</span>
              <div>
                <h3>{exercise.title}</h3>
                <p className="small">{exercise.duration} · {exercise.instruction}</p>
                <Link className="btn small primary" style={{ marginTop: 8 }} href={`/entrainement?exercise=${exercise.id}`}>Commencer</Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

export default function ExercicesPage() {
  return <Gate><ExercisesContent /></Gate>;
}
