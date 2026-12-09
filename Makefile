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
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/eslint.config.js))


# Set gh-pages source
GHPAGES_SRC := build/app/


# Include javascript-build
USE_JSDOM := 1
include Makefile.base


# The application (static/) and the tools are linted, and the application is covered, too
ESLINT_ARGS := $(ESLINT_ARGS) static/ tools/
C8_ARGS := $(C8_ARGS) --src static/


clean:
	rm -rf Makefile.base jsdoc.json eslint.config.js


help:
	@echo '            [app|run]'


.PHONY: app run
run: app
	python3 -m http.server --directory build/app


commit: app
app: doc
	rm -rf build/app/
	mkdir -p build/app/picosong/

    # Copy the application, its static files, and its dependencies - the picosong library (lib/) is one, as a package
    # (with its song-writing skill's file, and the styles' data, which the application fetches)
	cp -R \
		static/* \
		node_modules/bare-script \
		node_modules/picovox \
		build/doc \
		build/app/
	cp -R lib package.json README.md LICENSE SKILL.md styles.json build/app/picosong/

    # The song-writing skill's file, and the styles' data, are published at the root
	cp SKILL.md styles.json build/app/

    # Fix imports - there is no bundler, so a package import is a relative import
	for FILE in `find build/app/*/lib -name '*.js'`; do \
		sed -E -e "s/^import '([^\.])/import '..\/..\/\1/" -e "s/ from '([^\.])/ from '..\/..\/\1/" \
			-e "s/import\('([^\.])/import('..\/..\/\1/" $$FILE > $$FILE.tmp && \
		mv $$FILE.tmp $$FILE; \
	done
	for FILE in `find build/app/app build/app/lib -name '*.js'`; do \
		sed -E -e "s/^import '([^\.])/import '..\/\1/" -e "s/ from '([^\.])/ from '..\/\1/" \
			-e "s/import\('([^\.])/import('..\/\1/" $$FILE > $$FILE.tmp && \
		mv $$FILE.tmp $$FILE; \
	done
