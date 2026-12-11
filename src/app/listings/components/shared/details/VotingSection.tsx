import { type PropsWithChildren } from 'react'

interface Props extends PropsWithChildren {
  id: string
}

export function VotingSection(props: Props) {
  return (
    <div className="mb-6" id={props.id}>
      <h2 className="text-lg font-semibold text-gray-700 dark:text-gray-200 mb-1">Success Rate</h2>
      {props.children}
    </div>
  )
}
