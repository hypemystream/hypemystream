import ar from "flag-icons/flags/4x3/ar.svg";
import at from "flag-icons/flags/4x3/at.svg";
import au from "flag-icons/flags/4x3/au.svg";
import az from "flag-icons/flags/4x3/az.svg";
import be from "flag-icons/flags/4x3/be.svg";
import br from "flag-icons/flags/4x3/br.svg";
import by from "flag-icons/flags/4x3/by.svg";
import ca from "flag-icons/flags/4x3/ca.svg";
import cd from "flag-icons/flags/4x3/cd.svg";
import ch from "flag-icons/flags/4x3/ch.svg";
import cl from "flag-icons/flags/4x3/cl.svg";
import co from "flag-icons/flags/4x3/co.svg";
import de from "flag-icons/flags/4x3/de.svg";
import dk from "flag-icons/flags/4x3/dk.svg";
import es from "flag-icons/flags/4x3/es.svg";
import fr from "flag-icons/flags/4x3/fr.svg";
import gb from "flag-icons/flags/4x3/gb.svg";
import ge from "flag-icons/flags/4x3/ge.svg";
import gr from "flag-icons/flags/4x3/gr.svg";
import hu from "flag-icons/flags/4x3/hu.svg";
import id from "flag-icons/flags/4x3/id.svg";
import ie from "flag-icons/flags/4x3/ie.svg";
import il from "flag-icons/flags/4x3/il.svg";
import it from "flag-icons/flags/4x3/it.svg";
import jm from "flag-icons/flags/4x3/jm.svg";
import jp from "flag-icons/flags/4x3/jp.svg";
import kg from "flag-icons/flags/4x3/kg.svg";
import kr from "flag-icons/flags/4x3/kr.svg";
import kz from "flag-icons/flags/4x3/kz.svg";
import mx from "flag-icons/flags/4x3/mx.svg";
import my from "flag-icons/flags/4x3/my.svg";
import ng from "flag-icons/flags/4x3/ng.svg";
import nl from "flag-icons/flags/4x3/nl.svg";
import no from "flag-icons/flags/4x3/no.svg";
import np from "flag-icons/flags/4x3/np.svg";
import nz from "flag-icons/flags/4x3/nz.svg";
import pe from "flag-icons/flags/4x3/pe.svg";
import ph from "flag-icons/flags/4x3/ph.svg";
import pl from "flag-icons/flags/4x3/pl.svg";
import pt from "flag-icons/flags/4x3/pt.svg";
import ro from "flag-icons/flags/4x3/ro.svg";
import sa from "flag-icons/flags/4x3/sa.svg";
import se from "flag-icons/flags/4x3/se.svg";
import sg from "flag-icons/flags/4x3/sg.svg";
import sk from "flag-icons/flags/4x3/sk.svg";
import th from "flag-icons/flags/4x3/th.svg";
import tr from "flag-icons/flags/4x3/tr.svg";
import ua from "flag-icons/flags/4x3/ua.svg";
import us from "flag-icons/flags/4x3/us.svg";
import vn from "flag-icons/flags/4x3/vn.svg";

const FLAGS = {
  AR: ar,
  AT: at,
  AU: au,
  AZ: az,
  BE: be,
  BR: br,
  BY: by,
  CA: ca,
  CD: cd,
  CH: ch,
  CL: cl,
  CO: co,
  DE: de,
  DK: dk,
  ES: es,
  FR: fr,
  GB: gb,
  GE: ge,
  GR: gr,
  HU: hu,
  ID: id,
  IE: ie,
  IL: il,
  IT: it,
  JM: jm,
  JP: jp,
  KG: kg,
  KR: kr,
  KZ: kz,
  MX: mx,
  MY: my,
  NG: ng,
  NL: nl,
  NO: no,
  NP: np,
  NZ: nz,
  PE: pe,
  PH: ph,
  PL: pl,
  PT: pt,
  RO: ro,
  SA: sa,
  SE: se,
  SG: sg,
  SK: sk,
  TH: th,
  TR: tr,
  UA: ua,
  US: us,
  VN: vn,
};

export function giftMarketFlagUrl(code) {
  const normalized = code.trim().toUpperCase().replace(/^UK$/, "GB");
  return FLAGS[normalized] ?? "";
}
