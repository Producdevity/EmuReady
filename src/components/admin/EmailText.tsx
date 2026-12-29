interface Props {
  email: string
}

export function EmailText(props: Props) {
  const domainStart = props.email.lastIndexOf('@') + 1

  return (
    <>
      {props.email.slice(0, domainStart)}
      <wbr />
      {props.email.slice(domainStart)}
    </>
  )
}
