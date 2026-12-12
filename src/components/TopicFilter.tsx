import { topics } from '../data/topics'

interface TopicOption {
  id: string
  titleRu: string
}

export function TopicFilter({
  value,
  onChange,
  options = topics,
}: {
  value: string
  onChange: (value: string) => void
  options?: TopicOption[]
}) {
  return (
    <label className="study-select">Тема
      <select aria-label="Выбор темы" value={value} onChange={event => onChange(event.target.value)}>
        <option value="all">Все темы</option>
        {options.map(topic => <option key={topic.id} value={topic.id}>{topic.titleRu}</option>)}
      </select>
    </label>
  )
}
