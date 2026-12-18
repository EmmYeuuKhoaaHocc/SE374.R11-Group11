# Tabs

`Tabs` wraps the accessible Radix tabs primitive behind a small NeuroScan API. Selection can be controlled with `value`/`onValueChange` or initialized with `defaultValue`.

```tsx
<Tabs defaultValue="overview">
  <TabsList aria-label="Request sections">
    <TabsTrigger value="overview">Overview</TabsTrigger>
    <TabsTrigger value="history">History</TabsTrigger>
  </TabsList>
  <TabsContent value="overview">Summary</TabsContent>
  <TabsContent value="history">Activity</TabsContent>
</Tabs>
```

Use `orientation="vertical"` for a vertical list and `activationMode="manual"` when arrow-key focus should not change the selected panel until Enter or Space.
