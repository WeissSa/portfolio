/**
 * View models for the Experience list. The list is flat content; only the
 * 3D↔DOM highlight flags change, so memoize the mapping and keep the component
 * presentational.
 */
import { useMemo } from 'react';
import { POSTS, postId, type Post } from '../content/posts';
import { selectPostDetailId, usePortfolioStore } from '../state/store';

export interface PostCardModel {
  id: string;
  post: Post;
  highlighted: boolean;
}

export function usePostCards(): readonly PostCardModel[] {
  const hoveredPostId = usePortfolioStore((state) => state.hoveredPostId);
  const selectedPostId = usePortfolioStore(selectPostDetailId);

  return useMemo(
    () =>
      POSTS.map((post) => {
        const id = postId(post);
        return {
          id,
          post,
          highlighted: id === hoveredPostId || id === selectedPostId,
        };
      }),
    [hoveredPostId, selectedPostId],
  );
}
