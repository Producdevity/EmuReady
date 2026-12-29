interface Props {
  count: number
  label: string
  onClick: () => void
}

function FollowCountButton(props: Props) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
    >
      <span className="font-semibold text-gray-900 dark:text-white">{props.count}</span>{' '}
      {props.label}
    </button>
  )
}

export default FollowCountButton
