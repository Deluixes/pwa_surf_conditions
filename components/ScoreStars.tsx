'use client';

interface ScoreStarsProps {
  score: number;
  showScore?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export default function ScoreStars({ score, showScore = true, size = 'md' }: ScoreStarsProps) {
  const starCount = score >= 9 ? 4 : score >= 7 ? 3 : score >= 5 ? 2 : 1;

  const sizeClasses = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-xl',
  };

  const colorClasses =
    score >= 7 ? 'text-green-400' :
    score >= 5 ? 'text-yellow-400' :
    'text-red-400';

  return (
    <div className={`flex items-center gap-1 ${sizeClasses[size]}`}>
      <span className={colorClasses}>
        {'⭐'.repeat(starCount)}
      </span>
      {showScore && (
        <span className="text-white/80 ml-1">
          {score}/10
        </span>
      )}
    </div>
  );
}