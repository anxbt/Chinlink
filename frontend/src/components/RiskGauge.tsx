import { motion } from "framer-motion";

interface RiskGaugeProps {
  score: number;
  size?: number;
}

const getColor = (score: number) => {
  if (score <= 30) return "hsl(145, 63%, 49%)";
  if (score <= 60) return "hsl(43, 100%, 39%)";
  if (score <= 79) return "hsl(30, 80%, 50%)";
  return "hsl(0, 62%, 55%)";
};

const RiskGauge = ({ score, size = 80 }: RiskGaugeProps) => {
  const strokeWidth = size * 0.08;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / 100) * circumference;
  const color = getColor(score);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(215, 14%, 18%)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference - progress }}
          transition={{ duration: 1, ease: "easeOut" }}
        />
      </svg>
      <span
        className="absolute font-mono font-medium"
        style={{ fontSize: size * 0.24, color }}
      >
        {score}
      </span>
    </div>
  );
};

export default RiskGauge;
