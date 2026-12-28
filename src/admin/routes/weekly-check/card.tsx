import { Container, Heading, Table, Text } from "@medusajs/ui"
import type { CardText } from "./to-text"

/** The texts are English, so the card stays left to right when the admin is not. */
export const Card = ({ text }: { text: CardText }) => (
  <Container dir="ltr" className="flex flex-col gap-y-4">
    <div className="flex items-center justify-between gap-x-4">
      <Heading level="h1">Weekly check</Heading>
      <Text size="small" className="text-ui-fg-subtle">
        {text.week}
      </Text>
    </div>

    {text.late && <Text className="text-ui-fg-error">{text.late}</Text>}

    <div>
      <Heading level="h2">{text.title}</Heading>
      {text.details.map((sentence) => (
        <Text key={sentence} className="text-ui-fg-subtle">
          {sentence}
        </Text>
      ))}
    </div>

    {text.bars.length > 0 && (
      <div aria-hidden className="max-w-md">
        <div className="flex h-24 items-end gap-x-1">
          {text.bars.map((height, week) => (
            <div
              key={week}
              className={
                week === text.bars.length - 1
                  ? "bg-ui-bg-interactive flex-1"
                  : "bg-ui-tag-neutral-icon flex-1"
              }
              style={{ height: `${height}%`, minHeight: 2 }}
            />
          ))}
        </div>
        <Text size="small" className="text-ui-fg-muted">
          {text.bars.length} weeks
        </Text>
      </div>
    )}

    {text.facts.length > 0 && (
      <div>
        {text.facts.map(({ name, value }) => (
          <div key={name} className="flex gap-x-4">
            <Text className="text-ui-fg-subtle w-24 shrink-0">{name}</Text>
            <Text>{value}</Text>
          </div>
        ))}
      </div>
    )}

    {text.categories.length > 0 && (
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Category</Table.HeaderCell>
            <Table.HeaderCell>Lines this week</Table.HeaderCell>
            <Table.HeaderCell>Usually</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {text.categories.map(({ name, current, usual }, position) => (
            <Table.Row key={position}>
              <Table.Cell>{name}</Table.Cell>
              <Table.Cell>{current}</Table.Cell>
              <Table.Cell>{usual}</Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    )}

    {text.closing.length > 0 && (
      <div>
        {text.closing.map((sentence) => (
          <Text key={sentence}>{sentence}</Text>
        ))}
      </div>
    )}
  </Container>
)
