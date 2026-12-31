const pressKitButton = { text: "EPK", url: "epk.html", buttonType: "link", navKey: "epk" };

export function addPressKitButton(buttons = []) {
  if (buttons.some(button => button?.navKey === "epk")) return buttons;

  const existingIndex = buttons.findIndex(button => /^(?:\.?\/)?epk\.html$/i.test(button?.url || ""));
  if (existingIndex >= 0) {
    return buttons.map((button, index) => index === existingIndex ? { ...button, navKey: "epk" } : button);
  }

  const adminIndex = buttons.findIndex(button =>
    /^(?:\.?\/)?admin\.html$/i.test(button?.url || "") || /^admin$/i.test(button?.text?.trim() || "")
  );
  const insertIndex = adminIndex === -1 ? buttons.length : adminIndex;
  const style = buttons[insertIndex - 1] || buttons[insertIndex];
  return [...buttons.slice(0, insertIndex), { ...style, ...pressKitButton }, ...buttons.slice(insertIndex)];
}

export function withPressKitLink(data) {
  return {
    ...data,
    content: data.content.map(block => {
      if (block?.type !== "HeaderNav") return block;
      const buttons = addPressKitButton(block.props?.buttons);
      return buttons === block.props?.buttons ? block : { ...block, props: { ...block.props, buttons } };
    })
  };
}

function pressKitSection(id, title, html) {
  return {
    type: "Embed",
    props: {
      id: `graverobber-epk-${id}`,
      title,
      paddingY: 26,
      paddingX: 24,
      html: `<div id="${id}" class="gr-epk ${id === "intro" ? "gr-epk-intro" : "gr-epk-section"}">${html}
</div>`
    }
  };
}

export function createPressKitContent() {
  return [
    pressKitSection("intro", "Electronic Press Kit", `
  <div class="gr-epk-hero">
    <div class="gr-epk-logo-frame">
      <img class="gr-epk-logo" src="/assets/grave-robber-skull.png" alt="Grave Robber official skull logo" width="1024" height="1024">
    </div>
    <div>
      <p class="gr-epk-kicker">American Theatrical Horror Punk · Fort Wayne, Indiana</p>
      <h1>Grave Robber</h1>
      <p class="gr-epk-tagline">Horror Punk From Beyond the Grave</p>
      <p>22 years on the road. An original, theatrically driven punk rock show with macabre characters, melodic hooks, theatrical costumes, stage props, dramatic lighting and a devoted audience drawn from horror, punk, metal and goth culture.</p>
      <div class="gr-epk-links">
        <a class="gr-epk-button gr-epk-primary" href="#booking">Booking Inquiries</a>
        <a class="gr-epk-button" href="/epk-assets/documents/Grave_Robber_One_Page_Booking_Sheet_Secular.pdf" download>Download Booking Sheet</a>
        <a class="gr-epk-button" href="https://graverobberpunk.bandcamp.com/">Full Discography</a>
      </div>
    </div>
  </div>
  <nav class="gr-epk-links gr-epk-index" aria-label="Press kit sections">
    <a href="index.html">Official Website</a>
    <a href="#touring">Touring</a>
    <a href="#show">The Show</a>
    <a href="#music">Music</a>
    <a href="#gallery">Photos</a>
    <a href="#booking">Booking</a>
  </nav>`),
    pressKitSection("overview", "Touring at a Glance", `
  <img class="gr-epk-photo" src="/epk-assets/images/Grave_Robber_Live_Photo.jpg" alt="Grave Robber onstage under purple and green lights" width="959" height="335" loading="lazy">
  <div class="gr-epk-links">
    <a class="gr-epk-button" href="/epk-assets/images/Grave_Robber_Live_Photo.jpg" download>Download Live Photo</a>
  </div>
  <div class="gr-epk-grid gr-epk-facts">
    <div class="gr-epk-card"><strong>22 Years</strong><p>Touring history since 2005</p></div>
    <div class="gr-epk-card"><strong>U.S. + Mexico</strong><p>International touring</p></div>
    <div class="gr-epk-card"><strong>Full Catalog</strong><p>Albums, EPs and singles</p></div>
  </div>`),
    pressKitSection("touring", "22 Years on the Road", `
  <h2>22 Years on the Road</h2>
  <p>Since 2005, Grave Robber has toured across the United States and undertaken multiple tours in Mexico, bringing its original horror punk to clubs, concert venues, festivals, special events and stages shared with internationally recognized punk, horror punk, psychobilly and metal acts.</p>
  <h3>Grave Robber Has Shared the Stage With</h3>
  <div class="gr-epk-grid">
    <ul class="gr-epk-card"><li>Misfits</li><li>Michale Graves</li><li>Doyle</li><li>Wednesday 13</li></ul>
    <ul class="gr-epk-card"><li>Blitzkid</li><li>Calabrese</li><li>First Jason</li><li>The Jasons</li></ul>
    <ul class="gr-epk-card"><li>Dr. Chud’s X-Ward</li><li>D.R.I.</li><li>The Koffin Kats</li><li>Supersuckers</li><li>The Rumours</li></ul>
  </div>
  <h3>Selected Performance Highlights</h3>
  <div class="gr-epk-grid">
    <div class="gr-epk-card">
      <h4>Supersuckers &amp; The Rumours</h4>
      <p>Opened their sold-out U.S. tour finale at the Melody Inn, Indianapolis, on <time datetime="2026-10-17">October 17, 2026</time>.</p>
      <a href="https://otherpeoplesmusic.net/HTML/concert_rev_2026.html">Concert Review</a>
    </div>
    <div class="gr-epk-card">
      <h4>International Touring</h4>
      <p>Multiple tours of Mexico, including the Warning Tour México, which inspired the limited Mexican import <em>Los Muertos Resucitaran</em>.</p>
    </div>
    <div class="gr-epk-card">
      <h4>Festival Appearances</h4>
      <p>Halloween Punk &amp; Alt Fest, Under the Killing Moon and Warriors of Metal Fest VII pre-festival showcase.</p>
    </div>
  </div>
  <h3>Recent U.S. Tour Stops</h3>
  <ul class="gr-epk-stops">
    <li>Live Wire Lounge, Chicago, IL</li>
    <li>Melody Inn, Indianapolis, IN</li>
    <li>Blind Bob’s, Dayton, OH</li>
    <li>Hop Springs, Murfreesboro, TN</li>
    <li>Queen City Riverboats, Dayton, KY</li>
  </ul>
  <div class="gr-epk-links"><a class="gr-epk-button" href="https://www.bandsintown.com/a/370380-grave-robber">Tour History</a></div>`),
    pressKitSection("show", "The Show", `
  <h2>The Show</h2>
  <p>Formed in Fort Wayne, Indiana, in 2005, Grave Robber blends melodic punk, metal-edged guitars and gothic atmosphere with the visual language of classic and modern horror. Behind the skeleton costumes, dark stage imagery and memorable choruses is an established original band with more than two decades of recorded music.</p>
  <p>Grave Robber brings a cohesive theatrical presentation to original music, with theatrical costuming, stage props, dramatic lighting and custom blacklight-reactive backdrops.</p>
  <p>Available for headline, direct support and festival bookings. Standard performances are 45–60 minutes, with final set length confirmed during booking.</p>
  <div class="gr-epk-grid">
    <div class="gr-epk-card"><h3>Halloween &amp; Horror Events</h3><p>A concert built around horror culture, visual atmosphere and the Halloween season.</p></div>
    <div class="gr-epk-card"><h3>Punk, Metal &amp; Goth Bills</h3><p>An original touring act for compatible headliners and regional packages.</p></div>
    <div class="gr-epk-card"><h3>Concert Venues &amp; Festivals</h3><p>A recognizable stage identity and music that gives event marketing a strong visual focus.</p></div>
  </div>`),
    pressKitSection("video", "Live Performance", `
  <h2>Live Performance</h2>
  <div class="gr-epk-links">
    <a class="gr-epk-button gr-epk-primary" href="https://youtu.be/3fkWPRTbl4E" target="_blank" rel="noopener noreferrer">Watch Live Performance</a>
    <a class="gr-epk-button" href="https://www.youtube.com/@graverobberpunk">Official YouTube Channel</a>
  </div>`),
    pressKitSection("music", "Explore the Discography", `
  <h2>Explore the Discography</h2>
  <p>More than two decades of albums, EPs, singles and special releases.</p>
  <div class="gr-epk-grid">
    <div class="gr-epk-card"><h3>Bandcamp</h3><a href="https://graverobberpunk.bandcamp.com/">Complete Available Discography</a></div>
    <div class="gr-epk-card"><h3>Spotify</h3><a href="https://open.spotify.com/artist/4D34aUp0OsDs8mAEWPIP7c">Stream Grave Robber</a></div>
    <div class="gr-epk-card"><h3>Apple Music</h3><a href="https://music.apple.com/us/artist/grave-robber/279558434">Listen on Apple Music</a></div>
    <div class="gr-epk-card"><h3>All Official Links</h3><a href="https://linktr.ee/graverobberpunk">Listen, Watch and Follow</a></div>
  </div>`),
    pressKitSection("gallery", "Grave Robber Live", `
  <h2>Grave Robber Live</h2>
  <div class="gr-epk-grid gr-epk-gallery">
    <img class="gr-epk-photo" src="https://res.cloudinary.com/dpgbw7qtk/image/upload/v1789883834/band-sites/graverobber/f4dop204jflheynynigl.jpg" alt="Grave Robber performing in front of a crowd" loading="lazy">
    <img class="gr-epk-photo" src="https://res.cloudinary.com/dpgbw7qtk/image/upload/v1781658856/band-sites/graverobber/t4lp7a1pocttwxvprumo.jpg" alt="Grave Robber on a purple-lit stage" loading="lazy">
    <img class="gr-epk-photo" src="https://res.cloudinary.com/dpgbw7qtk/image/upload/v1781658853/band-sites/graverobber/uxhctfjwmcsv4ivgfx7d.jpg" alt="Grave Robber vocalist performing under yellow lights" loading="lazy">
    <img class="gr-epk-photo" src="https://res.cloudinary.com/dpgbw7qtk/image/upload/v1789883826/band-sites/graverobber/zcyftlah5xfugc3hm5x5.jpg" alt="Grave Robber drummer with skulls around the drum kit" loading="lazy">
    <img class="gr-epk-photo" src="https://res.cloudinary.com/dpgbw7qtk/image/upload/v1789883828/band-sites/graverobber/kppwtbdelf4ehlzurjvf.jpg" alt="Grave Robber guitarist under purple stage lighting" loading="lazy">
    <img class="gr-epk-photo" src="https://res.cloudinary.com/dpgbw7qtk/image/upload/v1789883830/band-sites/graverobber/oismfoya4u6ivpvzk4f4.jpg" alt="Grave Robber bassist performing in costume" loading="lazy">
  </div>
  <div class="gr-epk-links"><a class="gr-epk-button" href="gallery.html">Complete Photo Gallery</a></div>`),
    pressKitSection("press", "Press and Industry", `
  <h2>Press and Industry</h2>
  <div class="gr-epk-grid">
    <figure class="gr-epk-card">
      <blockquote>“signature collision of punk energy and theatrical horror”</blockquote>
      <figcaption><a href="https://roxxrecords.com/collections/releases-cmd/products/grave-robber-black-roses-2026-cd-ep">Roxx Records</a></figcaption>
    </figure>
    <figure class="gr-epk-card">
      <blockquote>“their own unique twist of terror”</blockquote>
      <figcaption><a href="https://www.toxicmetalzine.com/post/indiana-horror-punks-grave-robber-release-covers-album-the-cellar-sessions">Toxic Metal Zine</a></figcaption>
    </figure>
  </div>`),
    pressKitSection("downloads", "Production and Press Assets", `
  <h2>Production and Press Assets</h2>
  <div class="gr-epk-links">
    <a class="gr-epk-button" href="mailto:graverobber.punk@gmail.com?subject=Grave%20Robber%20Stage%20Plot%20and%20Input%20List">Request Stage Plot &amp; Input List</a>
    <a class="gr-epk-button" href="/epk-assets/documents/Grave_Robber_One_Page_Booking_Sheet_Secular.pdf" download>Booking Sheet</a>
    <a class="gr-epk-button" href="/epk-assets/press/Grave_Robber_Press_Kit_Secular.zip" download>Press Kit ZIP</a>
  </div>`),
    pressKitSection("booking", "Booking", `
  <h2>Bring Grave Robber to Your Stage</h2>
  <p>For live booking, festival submissions, technical information and approved press assets, contact:</p>
  <h3>Shawn Browning</h3>
  <address><a href="mailto:graverobber.punk@gmail.com">graverobber.punk@gmail.com</a></address>
  <div class="gr-epk-links">
    <a class="gr-epk-button gr-epk-primary" href="mailto:graverobber.punk@gmail.com?subject=Grave%20Robber%20Booking%20Inquiry">Book Grave Robber</a>
    <a href="index.html">Official Website</a>
    <a href="https://linktr.ee/graverobberpunk">Linktree</a>
  </div>
  <p class="gr-epk-signature">Grave Robber · Fort Wayne, Indiana · Electronic Press Kit</p>`)
  ];
}
