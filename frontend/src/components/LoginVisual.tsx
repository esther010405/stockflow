import photo from "../assets/boutique.jpg";

const SOURCE = "https://commons.wikimedia.org/wiki/File:A_woman_purchasing_food_stuff_from_a_provision_store.jpg";

/** Panneau photo de la page de connexion. */
export default function LoginVisual() {
  return (
    <div className="relative hidden overflow-hidden bg-slate-900 text-white md:block">
      <img
        src={photo}
        alt="Une commerçante dans son épicerie remplie de sachets d'épices et de paniers de céréales"
        className="absolute inset-0 h-full w-full object-cover object-[42%_center]"
      />
      {/* Voile sombre pour que le texte reste lisible sur la photo */}
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/90 from-10% via-black/55 via-35% to-transparent to-60%" />

      <div className="relative flex h-full flex-col justify-end p-8 xl:p-14">
        <h2 className="text-4xl font-bold leading-tight xl:text-5xl">
          Votre boutique,
          <br />
          sous contrôle.
        </h2>
        <p className="mt-4 max-w-md text-lg text-white/90">
          Suivez votre stock, encaissez vos ventes et visualisez votre bénéfice en temps réel.
        </p>
        <p className="mt-8 text-[11px] text-white/70">
          Photo :{" "}
          <a href={SOURCE} target="_blank" rel="noreferrer" className="underline">Umshushima, Wikimedia Commons</a>
          {" · "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noreferrer" className="underline">CC BY-SA 4.0</a>
          {" · recadrée"}
        </p>
      </div>
    </div>
  );
}
