import JSZip from 'jszip';
import { BLUEPRINT_REGISTRY } from '../sim/blueprints';
import { GUIDE_CATEGORIES } from '../sim/guideData';
import { getGuideItemIconDataUrl } from './bookTextures';
import { buildJavaFiles } from './javaFiles';
import { ModBundleOptions, ModFileEntry } from './types';
import {
  WORKSTATION_TEXTURE_SPECS,
  buildBuildersWorkbenchModelJson,
  buildForemansDeskModelJson,
  getWorkstationTextureDataUrl,
} from './workstationTextures';

function buildGradleFiles(opts: ModBundleOptions): ModFileEntry[] {
  return [
    {
      path: 'gradle.properties',
      language: 'properties',
      category: 'Gradle & Config',
      description: 'Version matrix pinned to Minecraft 26.2 / Java 25 with Gradle daemon, parallel, and build caching enabled.',
      content: `# Local & CI build speedups
org.gradle.jvmargs=-Xmx2G
org.gradle.daemon=true
org.gradle.parallel=true
org.gradle.caching=true

minecraft_version=${opts.mcVersion}
loader_version=${opts.fabricLoaderVersion}
loom_version=${opts.loomVersion}
fabric_version=${opts.fabricApiVersion}
mod_version=${opts.modVersion}
maven_group=net.buildermod
archives_base_name=${opts.modId}
`,
    },
    {
      path: '.gitignore',
      language: 'properties',
      category: 'Gradle & Config',
      description: 'Keeps build outputs, Gradle caches, and IDE files out of your GitHub repository while keeping the Gradle wrapper committed.',
      content: `# Gradle & build outputs
.gradle/
build/
run/
out/

# Keep the Gradle wrapper committed for CI builds
!gradlew
!gradlew.bat
!gradle/wrapper/gradle-wrapper.jar
!gradle/wrapper/gradle-wrapper.properties

# IDE metadata
.idea/
*.iml
*.ipr
*.iws
.vscode/
.settings/
.classpath
.project

# OS files
.DS_Store
Thumbs.db
`,
    },
    {
      path: 'gradle/wrapper/gradle-wrapper.properties',
      language: 'properties',
      category: 'Gradle & Config',
      description: 'Pins Gradle 9.5.0 (required by Fabric Loom 1.17.1 and Java 25 for Minecraft 26.2) with SHA-256 verification.',
      content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-9.5.0-bin.zip
distributionSha256Sum=553c78f50dafcd54d65b9a444649057857469edf836431389695608536d6b746
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`,
    },
    {
      path: '.github/workflows/build.yml',
      language: 'yaml',
      category: 'Gradle & Config',
      description: 'GitHub Actions cloud build workflow (JDK 25, Gradle cache, bundled gradlew, manual trigger, uploads compiled mod-jar artifact).',
      content: `name: Build Mod

on:
  push:
    branches: [ main ]
  pull_request:
  workflow_dispatch: # lets you trigger it manually from GitHub's Actions tab

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK ${opts.javaVersion}
        uses: actions/setup-java@v4
        with:
          java-version: '${opts.javaVersion}' # matches Minecraft ${opts.mcVersion} target
          distribution: 'temurin'

      - name: Cache Gradle packages and wrapper
        uses: actions/cache@v4
        with:
          path: |
            ~/.gradle/caches
            ~/.gradle/wrapper
          key: \${{ runner.os }}-gradle-\${{ hashFiles('**/*.gradle*', '**/gradle-wrapper.properties', 'gradle.properties') }}
          restore-keys: |
            \${{ runner.os }}-gradle-

      - name: Make gradlew executable
        run: chmod +x gradlew

      - name: Build with Gradle
        run: ./gradlew build

      - name: Upload jar
        uses: actions/upload-artifact@v4
        with:
          name: mod-jar
          path: build/libs/*.jar
`,
    },
    {
      path: 'settings.gradle',
      language: 'gradle',
      category: 'Gradle & Config',
      description: 'Declares Fabric Maven plugin repository and project name.',
      content: `pluginManagement {
    repositories {
        maven {
            name = 'Fabric'
            url = 'https://maven.fabricmc.net/'
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

rootProject.name = '${opts.modId}'
`,
    },
    {
      path: 'build.gradle',
      language: 'gradle',
      category: 'Gradle & Config',
      description: 'Unobfuscated Fabric Loom Gradle build script targeting Java 25 and Minecraft 26.2.',
      content: `plugins {
    id 'net.fabricmc.fabric-loom' version '${opts.loomVersion}'
    id 'maven-publish'
}

version = project.mod_version
group = project.maven_group

base {
    archivesName = project.archives_base_name
}

repositories {
    mavenCentral()
    maven { url = 'https://maven.blamejared.com' } // Optional Patchouli Guide Book repository
}

dependencies {
    minecraft "com.mojang:minecraft:\${project.minecraft_version}"
    // Minecraft ${opts.mcVersion} ships unobfuscated — no mappings line is needed.
    implementation "net.fabricmc:fabric-loader:\${project.loader_version}"
    implementation "net.fabricmc.fabric-api:fabric-api:\${project.fabric_version}"

    // Optional: Uncomment once Patchouli publishes its ${opts.mcVersion} artifact
    // implementation "vazkii.patchouli:Patchouli:${opts.mcVersion}-92-FABRIC"
}

processResources {
    inputs.property "version", project.version
    inputs.property "minecraft_version", project.minecraft_version
    inputs.property "loader_version", project.loader_version

    filesMatching("fabric.mod.json") {
        expand(
            "version": project.version,
            "minecraft_version": project.minecraft_version,
            "loader_version": project.loader_version
        )
    }
}

tasks.withType(JavaCompile).configureEach {
    it.options.release = ${opts.javaVersion}
}

java {
    withSourcesJar()
    sourceCompatibility = JavaVersion.VERSION_${opts.javaVersion}
    targetCompatibility = JavaVersion.VERSION_${opts.javaVersion}
}

jar {
    from("LICENSE") {
        rename { "\${it}_\${project.base.archivesName.get()}" }
    }
}
`,
    },
    {
      path: 'README_BUILD_JAR.md',
      language: 'markdown',
      category: 'Gradle & Config',
      description: 'Cloud build guide (GitHub Actions) and local Gradle build instructions with speedup tips.',
      content: `# Builder Villager Mod (${opts.mcVersion} · Fabric ${opts.fabricLoaderVersion})

This archive is a complete Fabric Gradle project exported from **Foreman's Desk Studio**. Because a web browser cannot run \`javac\` or Gradle, you can build the playable \`.jar\` **in the cloud with GitHub Actions** (already configured!) or locally on your computer.

---

## Option 1: Build in the Cloud with GitHub Actions (Recommended)

A ready-to-run workflow is already included at **\`.github/workflows/build.yml\`** along with the full **Gradle 9.5.0 wrapper** (\`gradlew\`, \`gradlew.bat\`, \`gradle/wrapper/gradle-wrapper.jar\`, and \`gradle/wrapper/gradle-wrapper.properties\`). Because this mod targets **Fabric Loom 1.17.1** and **Java ${opts.javaVersion}**, Gradle **9.5.0** is pinned (Fabric Loom 1.17.1 requires Gradle plugin API 9.5.0+).

1. **Push this extracted folder to a GitHub repository** (public repos get unlimited free Actions minutes; private repos get 2,000 free minutes/month):
   \`\`\`bash
   git init
   git add .
   git commit -m "Add Builder Villager mod, Gradle wrapper, and CI build"
   git branch -M main
   git remote add origin https://github.com/<your-user>/<your-repo>.git
   git push -u origin main
   \`\`\`
2. **Wait for the build** (or trigger it anytime from **Actions → Build Mod → Run workflow**).
3. **Download your \`.JAR\`:** open **Actions → latest run → Artifacts → \`mod-jar.zip\`**. Inside \`mod-jar.zip\` is \`${opts.modId}-${opts.modVersion}.jar\`.
4. Copy that \`.jar\` into your Minecraft ${opts.mcVersion} \`mods/\` folder alongside Fabric API.

### Other Cloud Options
- **GitHub Codespaces / Gitpod:** Full cloud dev environment with your repo already cloned; the build runs on cloud servers instead of your machine.
- **Replit:** Supports Java/Gradle projects, though less suited to Fabric's toolchain specifically.

---

## Option 2: Build Locally (JDK ${opts.javaVersion} + Bundled Gradle 9.5.0 Wrapper)

\`\`\`bash
# 1. Extract this ZIP into a clean folder and open a terminal inside it
# 2. Run the bundled Gradle wrapper directly (no separate Gradle install needed):
./gradlew build          # macOS / Linux
gradlew.bat build        # Windows
\`\`\`

Your compiled mod will appear at:
\`\`\`
build/libs/${opts.modId}-${opts.modVersion}.jar
\`\`\`

### Local Build Speedups (Already Pre-Enabled!)
- \`org.gradle.daemon=true\`, \`org.gradle.parallel=true\`, and \`org.gradle.caching=true\` are already enabled in \`gradle.properties\`.
- Run \`./gradlew build --offline\` once dependencies have been downloaded and cached.
- Avoid running \`clean\` unless necessary — incremental builds are much faster.

---

## Bundled Assets & Notes
- \`assets/${opts.modId}/textures/entity/leader_builder.png\` — uploaded Foreman (Leader) 64×64 skin
- \`assets/${opts.modId}/textures/entity/bob_builder.png\` — uploaded Builder (Worker) 64×64 skin
- \`assets/${opts.modId}/textures/block/builders_workbench_*.png\` — ${opts.workbenchSkinUrl ? 'custom uploaded PNG overrides active faces' : 'built-in 16×16 pixel-art oak, cobblestone, blueprint mat & iron vise textures'}
- \`assets/${opts.modId}/textures/block/foremans_desk_*.png\` — ${opts.deskSkinUrl ? 'custom uploaded PNG overrides active faces' : 'built-in 16×16 pixel-art dark oak, blueprint sheet, brass trim & lantern textures'}
- \`assets/${opts.modId}/models/block/*.json\` — custom multi-element 3D Minecraft block models (non-opaque for clean desk/lantern rendering)
- \`BuilderGuideScreen.java\` — native 8-page Blueprint & Brass in-game book displaying all 3 crafting recipes (\`ItemStack\` slots) and Stage A/B villager-to-worker & crew recruiting steps (no Patchouli required)
- **Mappings check:** Update the Yarn build number in \`build.gradle\` if Fabric publishes a newer \`${opts.mcVersion}+build.X\` revision, and run \`./gradlew genSources\` inside IntelliJ IDEA to inspect any API signature differences.
- **Guide Book:** Patchouli JSON files for all 6 Builder/Leader categories live under \`data/${opts.modId}/patchouli_books/builder_guide/\`.
- **No external cross-mod dependencies:** Standalone Builder & Leader system only (no Golem, breeding, or gender mod references).
`,
    },
  ];
}

function buildResourceJsonFiles(opts: ModBundleOptions): ModFileEntry[] {
  const id = opts.modId;
  const files: ModFileEntry[] = [
    {
      path: 'src/main/resources/fabric.mod.json',
      language: 'json',
      category: 'Gradle & Config',
      description: 'Fabric mod manifest declaring main/client entrypoints, mixins, and Minecraft 26.2 dependencies.',
      content: JSON.stringify(
        {
          schemaVersion: 1,
          id,
          version: '${version}',
          name: 'Builder Villager Mod',
          description:
            'Standalone Builder & Leader (Foreman) villager professions with deposit-slot inventories, rotation-aware build orders, persistent rosters, and zone-split group builds.',
          authors: ['BuilderMod Studio'],
          license: 'MIT',
          environment: '*',
          entrypoints: {
            main: ['net.buildermod.villager.BuilderVillagerMod'],
            client: ['net.buildermod.villager.BuilderVillagerClient'],
          },
          mixins: [`${id}.mixins.json`],
          depends: {
            fabricloader: '>=0.18.4',
            minecraft: `~${opts.mcVersion}`,
            java: `>=${opts.javaVersion}`,
            'fabric-api': '*',
          },
          suggests: {
            patchouli: '*',
          },
        },
        null,
        2
      ),
    },
    {
      path: `src/main/resources/${id}.mixins.json`,
      language: 'json',
      category: 'Mixins',
      description: 'Mixin configuration registering VillagerEntityMixin, VillagerEntityRendererMixin, and VillagerProfessionLayerMixin.',
      content: JSON.stringify(
        {
          required: true,
          minVersion: '0.8',
          package: 'net.buildermod.villager.mixin',
          compatibilityLevel: `JAVA_${opts.javaVersion}`,
          mixins: ['VillagerEntityMixin'],
          client: ['VillagerEntityRendererMixin', 'VillagerProfessionLayerMixin'],
          injectors: {
            defaultRequire: 1,
          },
        },
        null,
        2
      ),
    },
    {
      path: `src/main/resources/assets/${id}/lang/en_us.json`,
      language: 'json',
      category: 'Assets & Guide JSON',
      description: 'English localization strings for blocks, professions, Guide Book item, and UI messages.',
      content: JSON.stringify(
        {
          [`block.${id}.builders_workbench`]: "Builder's Workbench",
          [`block.${id}.foremans_desk`]: "Foreman's Desk",
          [`item.${id}.builder_guide`]: "Builder's Guide",
          [`entity.minecraft.villager.${id}.builder`]: 'Builder',
          [`entity.minecraft.villager.${id}.leader`]: 'Foreman',
          [`message.${id}.already_linked`]: 'Already working for another foreman.',
          [`message.${id}.roster_full`]: `Roster full (${opts.rosterCap}/${opts.rosterCap}).`,
          [`message.${id}.too_far`]: 'Target location is too far from the villager.',
          [`message.${id}.overlap`]: 'Location already claimed by another active build.',
        },
        null,
        2
      ),
    },
    {
      path: `src/main/resources/assets/${id}/blockstates/builders_workbench.json`,
      language: 'json',
      category: 'Assets & Guide JSON',
      description: "Blockstate routing for the Builder's Workbench.",
      content: JSON.stringify(
        { variants: { '': { model: `${id}:block/builders_workbench` } } },
        null,
        2
      ),
    },
    {
      path: `src/main/resources/assets/${id}/blockstates/foremans_desk.json`,
      language: 'json',
      category: 'Assets & Guide JSON',
      description: "Blockstate routing for the Foreman's Desk.",
      content: JSON.stringify(
        { variants: { '': { model: `${id}:block/foremans_desk` } } },
        null,
        2
      ),
    },
    {
      path: `src/main/resources/assets/${id}/models/block/builders_workbench.json`,
      language: 'json',
      category: 'Assets & Guide JSON',
      description: "Custom multi-element 3D block model for Builder's Workbench (cabinet, overhanging tabletop & iron vise).",
      content: buildBuildersWorkbenchModelJson(id, Boolean(opts.workbenchSkinUrl)),
    },
    {
      path: `src/main/resources/assets/${id}/models/block/foremans_desk.json`,
      language: 'json',
      category: 'Assets & Guide JSON',
      description: "Custom multi-element 3D block model for Foreman's Desk (four legs, drawer cabinet, drafting deck & brass lantern).",
      content: buildForemansDeskModelJson(id, Boolean(opts.deskSkinUrl)),
    },
    {
      path: `src/main/resources/assets/${id}/models/item/builders_workbench.json`,
      language: 'json',
      category: 'Assets & Guide JSON',
      description: "Item model for Builder's Workbench.",
      content: JSON.stringify({ parent: `${id}:block/builders_workbench` }, null, 2),
    },
    {
      path: `src/main/resources/assets/${id}/models/item/foremans_desk.json`,
      language: 'json',
      category: 'Assets & Guide JSON',
      description: "Item model for Foreman's Desk.",
      content: JSON.stringify({ parent: `${id}:block/foremans_desk` }, null, 2),
    },
    {
      path: `src/main/resources/assets/${id}/models/item/builder_guide.json`,
      language: 'json',
      category: 'Assets & Guide JSON',
      description: "Item model pointing to the custom 32×32 Builder's Guide cover icon.",
      content: JSON.stringify(
        {
          parent: 'minecraft:item/generated',
          textures: { layer0: `${id}:item/builder_guide` },
        },
        null,
        2
      ),
    },
    {
      path: `src/main/resources/assets/${id}/items/builders_workbench.json`,
      language: 'json',
      category: 'Assets & Guide JSON',
      description: "Minecraft 26.2 client item definition routing Builder's Workbench to its block model.",
      content: JSON.stringify(
        { model: { type: 'minecraft:model', model: `${id}:block/builders_workbench` } },
        null,
        2
      ),
    },
    {
      path: `src/main/resources/assets/${id}/items/foremans_desk.json`,
      language: 'json',
      category: 'Assets & Guide JSON',
      description: "Minecraft 26.2 client item definition routing Foreman's Desk to its block model.",
      content: JSON.stringify(
        { model: { type: 'minecraft:model', model: `${id}:block/foremans_desk` } },
        null,
        2
      ),
    },
    {
      path: `src/main/resources/assets/${id}/items/builder_guide.json`,
      language: 'json',
      category: 'Assets & Guide JSON',
      description: "Minecraft 26.2 client item definition routing Builder's Guide to its item model.",
      content: JSON.stringify(
        { model: { type: 'minecraft:model', model: `${id}:item/builder_guide` } },
        null,
        2
      ),
    },
    {
      path: `src/main/resources/data/${id}/recipe/builders_workbench.json`,
      language: 'json',
      category: 'Assets & Guide JSON',
      description: "Crafting recipe for Builder's Workbench.",
      content: JSON.stringify(
        {
          type: 'minecraft:crafting_shaped',
          pattern: ['PP', 'CC'],
          key: {
            P: 'minecraft:oak_planks',
            C: 'minecraft:cobblestone',
          },
          result: { id: `${id}:builders_workbench`, count: 1 },
        },
        null,
        2
      ),
    },
    {
      path: `src/main/resources/data/${id}/recipe/foremans_desk.json`,
      language: 'json',
      category: 'Assets & Guide JSON',
      description: "Crafting recipe for Foreman's Desk.",
      content: JSON.stringify(
        {
          type: 'minecraft:crafting_shaped',
          pattern: ['PPP', ' L ', 'BBB'],
          key: {
            P: 'minecraft:paper',
            L: 'minecraft:lectern',
            B: 'minecraft:dark_oak_planks',
          },
          result: { id: `${id}:foremans_desk`, count: 1 },
        },
        null,
        2
      ),
    },
    {
      path: `src/main/resources/data/${id}/recipe/builder_guide.json`,
      language: 'json',
      category: 'Assets & Guide JSON',
      description: "3×3 replacement crafting recipe matching the Guide Book spread (Planks, Bricks, Book).",
      content: JSON.stringify(
        {
          type: 'minecraft:crafting_shaped',
          pattern: [' P ', 'LBL', ' P '],
          key: {
            P: 'minecraft:oak_planks',
            L: 'minecraft:brick',
            B: 'minecraft:book',
          },
          result: { id: `${id}:builder_guide`, count: 1 },
        },
        null,
        2
      ),
    },
    {
      path: 'src/main/resources/data/minecraft/tags/point_of_interest_type/acquirable_job_site.json',
      language: 'json',
      category: 'Assets & Guide JSON',
      description: 'Adds both Builder and Leader POIs to vanilla villager job-site acquisition.',
      content: JSON.stringify(
        {
          replace: false,
          values: [`${id}:builder_poi`, `${id}:leader_poi`],
        },
        null,
        2
      ),
    },
  ];

  // Blueprint JSON exports generated directly from BLUEPRINT_REGISTRY
  for (const bp of BLUEPRINT_REGISTRY) {
    const slug = bp.id.split(':')[1] ?? bp.id;
    files.push({
      path: `src/main/resources/data/${id}/blueprints/${slug}.json`,
      language: 'json',
      category: 'Blueprints & Rotation',
      description: `Blueprint metadata for ${bp.displayName} (${bp.tier}, ${bp.width}×${bp.length}×${bp.height}).`,
      content: JSON.stringify(
        {
          id: bp.id,
          display_name: bp.displayName,
          category: bp.category,
          tier: bp.tier,
          footprint: { width: bp.width, length: bp.length, height: bp.height },
          front_facing: bp.frontFacing,
          is_farm: bp.isFarm,
          materials: bp.materials.map((m) => ({ item: `minecraft:${m.material}`, count: m.required })),
        },
        null,
        2
      ),
    });
  }

  // Patchouli 6-category Builder Field Guide JSON (strictly Builder & Leader only)
  files.push({
    path: `src/main/resources/data/${id}/patchouli_books/builder_guide/book.json`,
    language: 'json',
    category: 'Assets & Guide JSON',
      description: "Patchouli book definition matching the Blueprint & Brass Builder's Guide cover.",
      content: JSON.stringify(
        {
          name: "Builder's Guide",
          landing_text:
            'Complete field manual for the Builder profession, material deposits, build orders, and Leader/crew rosters.',
          version: 1,
          use_resource_pack: true,
          model: `${id}:builder_guide`,
          book_texture: 'patchouli:textures/gui/book_blue.png',
          creative_tab: 'minecraft:tools_and_utilities',
          show_progress: true,
        },
        null,
        2
      ),
  });

  // Patchouli intro & crafting recipe entries using real in-game crafting table grids
  files.push({
    path: `src/main/resources/data/${id}/patchouli_books/builder_guide/en_us/entries/profession/mod_intro.json`,
    language: 'json',
    category: 'Assets & Guide JSON',
    description: 'Patchouli introduction entry with real in-game crafting recipe for Builder’s Workbench & Builder’s Guide.',
    content: JSON.stringify(
      {
        name: 'Welcome & Crafting Recipes',
        category: `${id}:profession`,
        icon: `${id}:builder_guide`,
        sortnum: 0,
        pages: [
          {
            type: 'patchouli:text',
            text: 'Welcome to the Builder Villager Mod! Place a Builder’s Workbench near an unemployed villager to assign a Builder, or a Foreman’s Desk to assign a Leader who manages a crew of up to 8 Builders.',
          },
          {
            type: 'patchouli:crafting',
            recipe: `${id}:builders_workbench`,
            text: 'Place on flat ground to create a Builder job site (radius 48, max 1 villager).',
          },
          {
            type: 'patchouli:crafting',
            recipe: `${id}:foremans_desk`,
            text: 'Place near an unemployed villager to create a Leader (Foreman) job site.',
          },
          {
            type: 'patchouli:crafting',
            recipe: `${id}:builder_guide`,
            text: 'Craft a replacement Builder’s Guide anytime if lost.',
          },
        ],
      },
      null,
      2
    ),
  });

  // Patchouli Stage A & B worker assignment + Foreman crew recruiting guide
  files.push({
    path: `src/main/resources/data/${id}/patchouli_books/builder_guide/en_us/entries/profession/worker_and_crew_guide.json`,
    language: 'json',
    category: 'Assets & Guide JSON',
    description: 'Patchouli step-by-step guide for turning unemployed villagers into Builder workers and recruiting them onto a Foreman crew.',
    content: JSON.stringify(
      {
        name: 'Making Workers & Recruiting Crews',
        category: `${id}:profession`,
        icon: `${id}:foremans_desk`,
        sortnum: 1,
        pages: [
          {
            type: 'patchouli:text',
            title: 'Stage A: Make a Builder Worker',
            text: '1. Craft & place a Builder’s Workbench on flat ground.$(br)2. Bring an unemployed villager within 48 blocks (not a nitwit and no prior trades).$(br)3. Wait during work hours for green particles — the villager claims the bench (1 per block) and puts on the Builder outfit.$(br)4. Right-click to open the solo Build-Order GUI.',
          },
          {
            type: 'patchouli:text',
            title: 'Stage B: Foreman & Crew Roster',
            text: '1. Place a Foreman’s Desk near an unemployed villager so they become a Foreman (Leader).$(br)2. Right-click the Foreman to open the Roster GUI.$(br)3. Press Recruit Builder and click any free Builder worker to link them (max 8 per Foreman; exclusive to one Foreman).$(br)4. Use Dismiss in the roster list to unlink safely anytime.',
          },
          {
            type: 'patchouli:text',
            title: 'If a Villager Ignores the Block',
            text: 'Check all four conditions:$(br)- Villager must have no prior trades (locked villagers keep their job).$(br)- Nitwits (green robes) never take jobs.$(br)- Claiming happens during daytime work hours.$(br)- Keep them within 48 blocks of an unclaimed workstation.',
          },
        ],
      },
      null,
      2
    ),
  });

  for (const cat of GUIDE_CATEGORIES) {
    files.push({
      path: `src/main/resources/data/${id}/patchouli_books/builder_guide/en_us/categories/${cat.id}.json`,
      language: 'json',
      category: 'Assets & Guide JSON',
      description: `Guide Book Category ${cat.number}: ${cat.title}.`,
      content: JSON.stringify(
        {
          name: `${cat.number}. ${cat.title}`,
          description: cat.subtitle,
          icon: cat.id === 'leaders' ? `${id}:foremans_desk` : `${id}:builders_workbench`,
          sortnum: cat.number,
          ...(cat.gatedBySoloBuild && opts.enableGuideGating
            ? { advancement: `${id}:completed_solo_build` }
            : {}),
        },
        null,
        2
      ),
    });

    for (const entry of cat.entries) {
      files.push({
        path: `src/main/resources/data/${id}/patchouli_books/builder_guide/en_us/entries/${cat.id}/${entry.id}.json`,
        language: 'json',
        category: 'Assets & Guide JSON',
        description: `Guide entry: ${entry.title}.`,
        content: JSON.stringify(
          {
            name: entry.title,
            category: `${id}:${cat.id}`,
            icon: `${id}:builder_guide`,
            pages: entry.paragraphs.map((text) => ({
              type: 'patchouli:text',
              text,
            })),
          },
          null,
          2
        ),
      });
    }
  }

  return files;
}

export function getAllModFiles(opts: ModBundleOptions): ModFileEntry[] {
  return [...buildGradleFiles(opts), ...buildJavaFiles(opts), ...buildResourceJsonFiles(opts)];
}

export interface BinaryAssetEntry {
  path: string;
  label: string;
  sizeNote: string;
  sourceUrl: string;
  kind?: 'texture' | 'wrapper';
  executable?: boolean;
}

export function getBundledBinaryAssets(opts: ModBundleOptions): BinaryAssetEntry[] {
  const assets: BinaryAssetEntry[] = [
    {
      path: 'gradlew',
      label: 'Unix/Linux Gradle Wrapper Script (Gradle 9.5.0)',
      sizeNote: '8.5 KB · POSIX sh (+x)',
      sourceUrl: '/gradle-wrapper/gradlew',
      kind: 'wrapper',
      executable: true,
    },
    {
      path: 'gradlew.bat',
      label: 'Windows Gradle Wrapper Batch Script (Gradle 9.5.0)',
      sizeNote: '2.7 KB · DOS batch',
      sourceUrl: '/gradle-wrapper/gradlew.bat',
      kind: 'wrapper',
    },
    {
      path: 'gradle/wrapper/gradle-wrapper.jar',
      label: 'Gradle 9.5.0 Wrapper JAR (SHA-256 verified)',
      sizeNote: '47 KB · Official binary',
      sourceUrl: '/gradle-wrapper/gradle-wrapper.jar',
      kind: 'wrapper',
    },
    {
      path: `src/main/resources/assets/${opts.modId}/textures/entity/leader_builder.png`,
      label: 'Leader_Builder.png (Foreman · Villager UV)',
      sizeNote: '64×64 RGBA · Villager UV',
      sourceUrl: '/assets/aistudio/leader_builder_villager.png',
      kind: 'texture',
    },
    {
      path: `src/main/resources/assets/${opts.modId}/textures/entity/bob_builder.png`,
      label: 'bob-the-builder-24504453.png (Worker · Villager UV)',
      sizeNote: '64×64 RGBA · Villager UV',
      sourceUrl: '/assets/aistudio/bob_builder_villager.png',
      kind: 'texture',
    },
  ];
  if (opts.workbenchSkinUrl) {
    assets.push({
      path: `src/main/resources/assets/${opts.modId}/textures/block/builders_workbench.png`,
      label: "Custom Builder's Workbench PNG",
      sizeNote: 'Uploaded in Skins',
      sourceUrl: opts.workbenchSkinUrl,
    });
  }
  if (opts.deskSkinUrl) {
    assets.push({
      path: `src/main/resources/assets/${opts.modId}/textures/block/foremans_desk.png`,
      label: "Custom Foreman's Desk PNG",
      sizeNote: 'Uploaded in Skins',
      sourceUrl: opts.deskSkinUrl,
    });
  }
  for (const spec of WORKSTATION_TEXTURE_SPECS) {
    const texUrl = getWorkstationTextureDataUrl(spec.id);
    if (texUrl) {
      assets.push({
        path: `src/main/resources/assets/${opts.modId}/textures/block/${spec.fileName}`,
        label: `${spec.block === 'builders_workbench' ? "Builder's Workbench" : "Foreman's Desk"} — ${spec.faceLabel}`,
        sizeNote: '16×16 RGBA · Pixel Art',
        sourceUrl: texUrl,
      });
    }
  }
  const guideIconDataUrl = getGuideItemIconDataUrl();
  if (guideIconDataUrl) {
    assets.push({
      path: `src/main/resources/assets/${opts.modId}/textures/item/builder_guide.png`,
      label: "Builder's Guide Item Icon (Blueprint & Brass)",
      sizeNote: '32×32 RGBA · Pixel Art',
      sourceUrl: guideIconDataUrl,
    });
  }
  return assets;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(',');
  const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export async function buildModZipBlob(opts: ModBundleOptions): Promise<{ blob: Blob; fileCount: number }> {
  const zip = new JSZip();
  const root = zip.folder(`${opts.modId}-${opts.mcVersion}-fabric`)!;

  const textFiles = getAllModFiles(opts);
  for (const f of textFiles) {
    root.file(f.path, f.content);
  }

  let binaryCount = 0;
  for (const asset of getBundledBinaryAssets(opts)) {
    try {
      if (asset.sourceUrl.startsWith('data:')) {
        root.file(asset.path, dataUrlToUint8Array(asset.sourceUrl));
        binaryCount++;
      } else {
        const res = await fetch(asset.sourceUrl);
        if (res.ok) {
          const buf = await res.arrayBuffer();
          root.file(
            asset.path,
            buf,
            asset.executable ? { unixPermissions: '755' } : undefined
          );
          binaryCount++;
        }
      }
    } catch {
      // Keep ZIP generation resilient even if an optional asset fetch fails
    }
  }

  const blob = await zip.generateAsync({ type: 'blob', platform: 'UNIX' });
  return { blob, fileCount: textFiles.length + binaryCount };
}

export async function downloadModZip(opts: ModBundleOptions): Promise<{ filename: string; fileCount: number }> {
  const { blob, fileCount } = await buildModZipBlob(opts);
  const filename = `${opts.modId}-${opts.mcVersion}-fabric.zip`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return { filename, fileCount };
}

export function downloadSingleFile(file: ModFileEntry): void {
  const name = file.path.split('/').pop() ?? 'file.txt';
  const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
