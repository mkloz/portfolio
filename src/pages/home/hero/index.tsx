import heroAvif from '@/assets/cinematic/images/portrait.avif';
import heroWebp from '@/assets/cinematic/images/portrait.webp';
import { hero } from '@/data/cinematic/home-copy';
import { ExperienceSwitch } from '@/experience/experience-switch';
import { useScrollIntoView } from '@/hooks/use-scroll-into-view';

// The motion version's hero, held still: the name, the role, the same three links and the photo.
export const Hero = () => {
  const scrollToSection = useScrollIntoView();
  const [role, place] = hero.role.split('/').map((part) => part.trim());

  return (
    <section id="hero" className="content-shell px-5 pb-16 pt-5 md:px-8 md:pb-24 lg:px-12">
      {/* Above the name, whose tall capitals reach up into this row. */}
      <div className="relative z-10 flex min-h-11 justify-end">
        <ExperienceSwitch className="inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors hover:text-foreground" />
      </div>

      <h1 aria-label={hero.name} className="simple-name">
        <span aria-hidden="true">Mykhailo</span> <span aria-hidden="true">Kloz</span>
      </h1>

      <div className="mt-6 flex flex-col gap-4 border-t border-current/20 pt-5 md:mt-8 md:flex-row md:items-center md:justify-between">
        <p className="text-base md:text-lg">
          {role} <span className="text-muted-foreground">/ {place}</span>
        </p>
        <nav aria-label="Primary navigation" className="flex flex-wrap gap-x-7 gap-y-1 text-base md:text-lg">
          {hero.navigation.map(([label, href, scene]) =>
            scene ? (
              <button
                key={label}
                type="button"
                onClick={() => scrollToSection('projects')}
                className="simple-link inline-flex min-h-11 items-center">
                {label} ↓
              </button>
            ) : (
              <a
                key={label}
                href={href}
                target={href.startsWith('http') ? '_blank' : undefined}
                rel={href.startsWith('http') ? 'noopener' : undefined}
                className="simple-link inline-flex min-h-11 items-center">
                {label} ↗
              </a>
            )
          )}
        </nav>
      </div>

      <picture>
        <source srcSet={heroAvif} type="image/avif" />
        <img
          src={heroWebp}
          width={1344}
          height={896}
          alt="Mykhailo Kloz, in a black T-shirt, looking to the side"
          fetchPriority="high"
          decoding="async"
          className="mt-8 aspect-[3/2] w-full object-cover md:mt-12 lg:aspect-[21/9] lg:object-[50%_4%]"
        />
      </picture>
    </section>
  );
};
