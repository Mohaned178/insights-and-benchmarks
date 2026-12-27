export type Section = { path: string[]; side: string | null; weeks: number[] }

export type EngineInput = { week: string; weekCount: number; sections: Section[] }

type Numbers = { weeks: number[]; usual: number; current: number; storeChangePct: number }

export type EngineResult = { week: string; engineVersion: string } & (
  | ({ status: "finding"; path: string[] | null; side: string | null } & Numbers)
  | ({
      status: "whole_store"
      categories: { category: string; usual: number; current: number }[]
    } & Numbers)
  | ({ status: "none" } & Numbers)
  | { status: "not_enough_data"; weeks: number[]; usual: number | null }
)
