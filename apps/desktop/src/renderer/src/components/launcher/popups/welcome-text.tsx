function welcomeStepName(kind, t2) {
  switch (kind) {
    case "account":
      return t2("Your username");
    case "country":
      return t2("Your country");
    case "gifts":
      return t2("Gift changes");
    case "whatsnew":
      return t2("What's new");
  }
}

export function welcomeQueueText(view, t2) {
  const where = t2("{current} of {total}", { current: view.position, total: view.total });
  return {
    position: view.position,
    total: view.total,
    text: (
      <>
        <b>{where}</b>
        {" · "}
        {view.next ? t2("Next: {step}", { step: welcomeStepName(view.next, t2) }) : t2("Last one")}
      </>
    ),
  };
}
