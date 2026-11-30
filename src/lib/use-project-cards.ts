/**
 * View models for the Projects shelf. Same highlight contract as the
 * Experience list: hover and selection come from the store, the cards are
 * derived once per change and the view only renders them.
 */
import { useMemo } from 'react';
import { PROJECTS, postId, type Post } from '../content/posts';
import { selectProjectDetailId, usePortfolioStore } from '../state/store';

export interface ProjectCardModel {
  id: string;
  post: Post;
  index: number;
  highlighted: boolean;
}

export function useProjectCards(): readonly ProjectCardModel[] {
  const hoveredProjectId = usePortfolioStore((state) => state.hoveredProjectId);
  const selectedProjectId = usePortfolioStore(selectProjectDetailId);

  return useMemo(
    () =>
      PROJECTS.map((post, index) => {
        const id = postId(post);
        return {
          id,
          post,
          index,
          highlighted: id === hoveredProjectId || id === selectedProjectId,
        };
      }),
    [hoveredProjectId, selectedProjectId],
  );
}
