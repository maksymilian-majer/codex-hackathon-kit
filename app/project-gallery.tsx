"use client";

import { useMemo, useRef, useState } from "react";

import type { GalleryProject } from "./api/gallery/projection";
import { webUrl } from "./review-links";

function searchText(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("ł", "l");
}

export function ProjectGallery({ projects }: { projects: GalleryProject[] }) {
  const [search, setSearch] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const index = useMemo(() => projects.map((project, key) => ({
    key,
    project,
    searchable: searchText([project.name, ...project.teamNames, project.description].join(" ")),
  })), [projects]);
  const terms = searchText(search.trim()).split(/\s+/).filter(Boolean);
  const matches = index.filter(({ searchable }) => terms.every((term) => searchable.includes(term)));

  return (
    <section className="project-gallery" aria-label="Submitted projects">
      {projects.length > 0 && (
        <div className="gallery-search" role="search">
          <div className="gallery-search-field">
            <label htmlFor="project-search">Search projects</label>
            <input id="project-search" ref={searchInput} type="search" value={search} placeholder="Project name, team, or description"
              onChange={(event) => setSearch(event.target.value)} />
          </div>
          {search && <button className="secondary" type="button" onClick={() => {
            setSearch("");
            searchInput.current?.focus();
          }}>Clear search</button>}
        </div>
      )}
      <p className="gallery-count" role="status">
        {terms.length ? `${matches.length} of ${projects.length} projects`
          : `${projects.length} ${projects.length === 1 ? "project" : "projects"}`}
      </p>
      {matches.length === 0 ? (
        <div className="card gallery-empty">
          <h2>{projects.length ? "No matching projects" : "No projects have been submitted yet"}</h2>
          {projects.length > 0 && <p>Try a different project name, team member, or keyword.</p>}
        </div>
      ) : (
        <div className="gallery-grid">
          {matches.map(({ key, project }) => {
            const demo = project.demoUrl && webUrl(project.demoUrl);
            return (
              <article className="card gallery-project" key={key}>
                <h2>{project.name}</h2>
                {project.teamNames.length > 0 && <p className="gallery-team">{project.teamNames.join(", ")}</p>}
                {project.description && <p className="gallery-description">{project.description}</p>}
                {demo && <a className="secondary gallery-demo" href={demo} target="_blank" rel="noopener noreferrer"
                  aria-label={`Watch demo for ${project.name}`}>Watch demo</a>}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
