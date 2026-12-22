import { useEffect } from "react";

/** Names the browser tab. Without a page name it is just the product. */
export function usePageTitle(page?: string) {
  useEffect(() => {
    document.title = page ? page + " · SkillPath" : "SkillPath";
    return () => {
      document.title = "SkillPath";
    };
  }, [page]);
}
