"use client";

import { useEffect, useState } from "react";
import { SiteMark } from "@/components/site-mark";
import { readModel, writeModel } from "@/components/use-model";

export default function ModelPage() {
  const [model, setModel] = useState("cursor");
  const [models, setModels] = useState<Array<{ id: string; label: string }>>([{ id: "cursor", label: "Cursor" }]);

  useEffect(() => {
    setModel(readModel());
    void fetch("/api/models")
      .then((response) => response.json())
      .then((data: { models?: Array<{ id: string; label: string }> }) => {
        if (data.models?.length) setModels(data.models);
      })
      .catch(() => undefined);
  }, []);

  return (
    <main className="page">
      <SiteMark />
      <h1>Model</h1>
      <p className="lede">
        Cursor is the default. A general question such as “What is Docker?” uses the model you pick here. Company questions still use the documents.
      </p>
      <div className="models" role="group" aria-label="Model">
        {models.map((item) => (
          <button
            key={item.id}
            type="button"
            data-on={model === item.id ? "true" : "false"}
            onClick={() => {
              writeModel(item.id);
              setModel(item.id);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
    </main>
  );
}
