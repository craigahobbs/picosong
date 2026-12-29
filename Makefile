# Licensed under the MIT License
# https://github.com/craigahobbs/picosong/blob/main/LICENSE


# Download javascript-build
JAVASCRIPT_BUILD_DIR ?= ../javascript-build
define WGET
ifeq '$$(wildcard $(notdir $(1)))' ''
$$(info Downloading $(notdir $(1)))
$$(shell [ -f $(JAVASCRIPT_BUILD_DIR)/$(notdir $(1)) ] && cp $(JAVASCRIPT_BUILD_DIR)/$(notdir $(1)) . || $(call WGET_CMD, $(1)))
endif
endef
WGET_CMD = if command -v wget >/dev/null 2>&1; then wget -q -c $(1); else curl -f -Os $(1); fi
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/Makefile.base))
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/jsdoc.json))


# Set gh-pages source
GHPAGES_SRC := build/site/


# Include javascript-build
include Makefile.base


# The tools are linted and covered, too, and the measuring pipelines are covered
LINT_ARGS := $(LINT_ARGS) tools/
COVER_ARGS := $(COVER_ARGS) --test-coverage-include='tools/**' --test-coverage-include='measure/**'


clean:
	rm -rf Makefile.base jsdoc.json


help:
	@echo '            [site]'


# The site: the API documentation, with the song-writing skill's file and the styles' data at its root - where they're
# published (see lib/skill.js) - and the pages of Song Markdown's guide (song-markdown/) and of the song and album
# models (model/), whose documents are generated (see tools/site.js)
.PHONY: site
commit: site
site: doc
	rm -rf build/site
	mkdir -p build/site
	rsync -a build/doc/ build/site/
	cp SKILL.md styles.json build/site/
	cp -R static/* build/site/
	$(NODE_SHELL) node tools/site.js build/site

_gh-pages: site
