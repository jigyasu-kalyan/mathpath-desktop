import { DOMAINS, TOPICS } from '../data/mathRoadmaps.js';

const LEVEL_RANK = {
  beginner: 1,
  intermediate: 2,
  explorer: 3,
};

export function buildPersonalizedRoadmap({
  selectedDomains = ['linear-algebra', 'probability'],
  level = 'beginner',
  goal = 'intuition',
  completedTopicIds = [],
  resources = [],
}) {
  const activeDomainIds = selectedDomains.length > 0 ? selectedDomains : ['linear-algebra'];
  const completedSet = new Set(completedTopicIds);
  const userLevelRank = LEVEL_RANK[level] || 1;

  const tracks = activeDomainIds
    .map((domainId) => {
      const domain = DOMAINS.find((d) => d.id === domainId);
      if (!domain) return null;

      const domainTopics = TOPICS.filter((t) => t.domainId === domainId)
        .sort((a, b) => a.order - b.order)
        .map((topic) => {
          const isCompleted = completedSet.has(topic.id);
          const prereqsMet = topic.prerequisites.every((pid) => completedSet.has(pid));
          const topicLevelRank = LEVEL_RANK[topic.level] || 1;

          const topicResources = resources
            .filter((r) => r.topicId === topic.id)
            .sort((a, b) => {
              const aMatch = (a.goalTags || []).includes(goal) ? 1 : 0;
              const bMatch = (b.goalTags || []).includes(goal) ? 1 : 0;
              if (aMatch !== bMatch) return bMatch - aMatch;
              return (b.upvotes || 0) - (a.upvotes || 0);
            });

          let status = 'upcoming';
          if (isCompleted) {
            status = 'completed';
          } else if (prereqsMet || topicLevelRank <= userLevelRank) {
            status = 'ready';
          } else {
            status = 'locked';
          }

          return {
            ...topic,
            status,
            isCompleted,
            prereqsMet,
            recommendedResourceCount: topicResources.length,
            topResource: topicResources[0] || null,
          };
        });

      const completedCount = domainTopics.filter((t) => t.isCompleted).length;
      const remainingMinutes = domainTopics
        .filter((t) => !t.isCompleted)
        .reduce((sum, t) => sum + t.estimatedMinutes, 0);

      const nextUp =
        domainTopics.find((t) => t.status === 'ready') ||
        domainTopics.find((t) => !t.isCompleted) ||
        domainTopics[0];

      return {
        domain,
        topics: domainTopics,
        completedCount,
        totalCount: domainTopics.length,
        progressPct: domainTopics.length > 0 ? Math.round((completedCount / domainTopics.length) * 100) : 0,
        remainingMinutes,
        nextUpTopicId: nextUp?.id || null,
      };
    })
    .filter(Boolean);

  const totalTopics = tracks.reduce((sum, tr) => sum + tr.totalCount, 0);
  const totalCompleted = tracks.reduce((sum, tr) => sum + tr.completedCount, 0);

  return {
    tracks,
    totalTopics,
    totalCompleted,
    overallPct: totalTopics > 0 ? Math.round((totalCompleted / totalTopics) * 100) : 0,
  };
}
