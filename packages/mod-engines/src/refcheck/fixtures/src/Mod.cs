// A mod built against the V1 game. Each line is one reference refcheck.test.ts has an expectation for.
public static class Mod
{
  public static void Run(Carryable c, Actor a, Inventory<int> i)
  {
    c.Durability = 1;
    c.Weight = 2;
    c.Hoisted();
    c.Take(a);
    c.Removed();
    new Carryable.Handle().Grab();
    i.Put(1);
    i.All();
    new Deleted().Use();
    new MovedToFirstpass().Stay();
  }
}
