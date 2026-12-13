# Table

`Table` provides semantic table primitives with a responsive horizontal-scroll wrapper. It does not sort, paginate, fetch, or transform data.

```tsx
import { Body, Caption, Cell, Head, Header, Row, Table } from "@neuroscan/ui";

<Table>
  <Caption>Recent requests</Caption>
  <Header>
    <Row><Head scope="col">Reference</Head><Head scope="col">Status</Head></Row>
  </Header>
  <Body>
    <Row><Cell>EDU-001</Cell><Cell>Open</Cell></Row>
  </Body>
</Table>
```

All primitives forward their native HTML props and refs. Use `scope="col"` or `scope="row"` on headers as appropriate.
