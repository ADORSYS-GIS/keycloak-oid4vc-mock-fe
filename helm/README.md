# EKS deployment

This chart runs the published frontend image with the bjw-s app-template chart.
The default configuration targets the `oid4vci-demo-env` realm and creates
authorization-code offers for `IdentityCredential` to exercise presentation
during issuance.

## Prerequisites

- The `datev-wallet` namespace, nginx ingress controller and public DNS routing.
- The `eudi-adorsys-tls` TLS Secret in `datev-wallet`, with a certificate valid
  for `oid4vci-mock-fe.eudi-adorsys.com`.
- The `oid4vci-demo-env` realm and `oid4vc-demo-public` client in Keycloak.
- Access to the public GHCR image from the cluster.

Before signing in, add these entries to the demo realm's Terraform configuration
and apply it to Keycloak, preserving any existing entries:

```hcl
oid4vc_demo_public_valid_redirect_uris = [
  # Include the other required redirect URIs as well.
  "https://oid4vci-mock-fe.eudi-adorsys.com/*"
]

oid4vc_demo_public_web_origins = [
  # Include the other required web origins as well.
  "https://oid4vci-mock-fe.eudi-adorsys.com"
]
```

If logout redirects are needed, include the frontend URL in
`oid4vc_demo_public_post_logout_redirect_uris`, using Keycloak's `##` separator.

## Install

```bash
helm dependency build ./helm
helm upgrade --install oid4vci-mock-fe ./helm \
  --namespace datev-wallet --wait
```

Review `values.yaml` before deploying. Update the image tag there when adopting
a new frontend release. The image accepts the `VITE_*` settings
at container startup, so the realm, credential configuration ID and issuance
flow can be changed without rebuilding it. The image is served from `/`; a
sub-path would require an image built with a matching `VITE_BASE_PATH`.

Check readiness with `kubectl -n datev-wallet get pods,svc,ingress` and open
https://oid4vci-mock-fe.eudi-adorsys.com. For the default PDI flow, sign in as
the PID-matching demo user and use an authorization-code offer.
