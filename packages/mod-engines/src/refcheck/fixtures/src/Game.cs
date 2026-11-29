// The two versions of a pretend game that refcheck.test.ts compares a mod against. rebuild.sh compiles
// this without V2 for the mod to bind to, then with V2 as "the game after a Steam update".
using System.Collections.Generic;
using System.Runtime.CompilerServices;

#if V2
[assembly: TypeForwardedTo(typeof(MovedToFirstpass))]
#endif

public class Actor { }

public class BaseThing
{
#if V2
  public int Hoisted() => 1;
#endif
}

public class Carryable : BaseThing
{
  public int Durability;
#if !V2
  public int Weight;
  public int Hoisted() => 1;
  public void Take(Actor actor) { }
  public void Removed() { }
#else
  public void Take(Actor actor, bool order = true) { }
#endif
  public class Handle
  {
    public void Grab() { }
  }
}

public class Inventory<T>
{
  public void Put(T item) { }
  public List<T> All() => new List<T>();
}

#if !V2
public class Deleted
{
  public void Use() { }
}

public class MovedToFirstpass
{
  public void Stay() { }
}
#endif
