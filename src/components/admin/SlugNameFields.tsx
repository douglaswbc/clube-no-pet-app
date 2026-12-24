"use client";

import { useState } from "react";
import { slugify } from "@/lib/slug";

/**
 * Nome + slug com autopreenchimento: o slug acompanha o nome até o admin
 * editá-lo manualmente; depois disso, o valor digitado é mantido.
 */
export default function SlugNameFields({ inputClass }: { inputClass: string }) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);

  return (
    <>
      <label>Nome<input
        className={inputClass}
        name="name"
        required
        minLength={2}
        maxLength={100}
        value={name}
        onChange={(event) => {
          const value = event.target.value;
          setName(value);
          if (!slugTouched) setSlug(slugify(value));
        }}
      /></label>
      <label>Identificador<input
        className={inputClass}
        name="slug"
        required
        pattern="[a-z0-9]+(-[a-z0-9]+)*"
        maxLength={80}
        value={slug}
        placeholder="gerado a partir do nome"
        onChange={(event) => {
          setSlugTouched(true);
          setSlug(event.target.value.toLowerCase());
        }}
      /></label>
    </>
  );
}
