SteamPipe templates. Replace APPID/DEPOTID placeholders after creating the app in Steamworks.
Layout per Valve's "Uploading to Steam" doc: https://partner.steamgames.com/doc/sdk/uploading
Run (from the SDK tools/ContentBuilder/builder folder):
  steamcmd +login <build-account> +run_app_build ..\scripts\app_build_APPID.vdf +quit
Never put credentials in the repo.
NOTE: inline FileMapping inside app_build is [UNVERIFIED - Source: partner.steamgames.com/doc/sdk/uploading]; the doc describes separate depot_build scripts. Per-OS depot targeting is set in Steamworks, not here.
