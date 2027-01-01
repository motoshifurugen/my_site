import { useSkills } from '../../(pages)/skills/skills'
import ChartHeader from '../molecules/ChartHeader'
import ChartRow from '../molecules/ChartRow'
import { buildTimelineYears } from '../molecules/skillTimelineLayout'

const SkillTimeline: React.FC = () => {
  const skills = useSkills()
  const max = 2024.9
  const { years, totalYears } = buildTimelineYears(max) // グラフの長さ

  return (
    <div className="relative w-full border-l-2 border-gray p-4">
      <ChartHeader years={years} totalYears={totalYears} />
      {skills.map((skill, index) => (
        <ChartRow key={index} skill={skill} totalYears={totalYears} />
      ))}
    </div>
  )
}

export default SkillTimeline
