(function () {
  'use strict';
  var app= angular.module('traipse');

app.controller('TourDetailCtrl', function(
  $scope, $state, $stateParams, $http, $localStorage, $timeout, 
  $ionicHistory, $ionicModal, $ionicPopup,
  TraipseData, MyData, AccountData, idFilter, idsFilter, uiGmapGoogleMapApi, orderedLocationsFilter) {

  $scope.goBack = function() {
    $ionicHistory.goBack();
  };

  // map defaults
  $scope.map = { 
    center: { latitude: 38.156981, longitude: -79.056817 }, 
    zoom: 15,
    control: {}
  };

  $scope.mapOptions = { disableDefaultUI: true };
  $scope.typeOptions = {
    ignoreHidden: true,
    maxZoom: 20,
    imagePath: 'img/markers/m'
  };

  $scope.$storage = $localStorage;

  if ($scope.$storage.currentLat && $scope.$storage.currentLng){
    $scope.map.center.latitude = $scope.$storage.currentLat;
    $scope.map.center.longitude = $scope.$storage.currentLng;
  }

  // An alert dialog
  $scope.showAlert = function(title, message) {
    var alertPopup = $ionicPopup.alert({
      title: title,
      template: message
    });
    alertPopup.then(function(res) {
      console.log('Alert fired');
    });
  };

  $scope.tourImgLoaded = false;
  $scope.setTourImgLoaded = function() {
    $scope.tourImgLoaded = true;
  };

  //needed for using underscore.js in the view logic
  $scope._ = _;

  $scope.submissionData = {};
  $scope.submissionData.submission = '';

  $scope.tour = idFilter($scope.$storage.traipseData.tours, $stateParams.tourId);

  // get sponsor information
  $scope.hasSponsor = (typeof $scope.tour.sponsor_name != 'undefined');
  if($scope.hasSponsor) {
    $scope.sponsorBgColor = $scope.tour.sponsor_bg_color;
    $scope.sponsorTextColor = $scope.tour.sponsor_text_color;
    $scope.sponsorName = $scope.tour.sponsor_name;
    $scope.sponsorText = $scope.tour.sponsor_text;
    $scope.sponsorImage = $scope.tour.sponsor_image;
    $scope.sponsorSplashImage = $scope.tour.sponsor_splash_image;

    // hack the scroller height to not overlap the sponsor banner
    $timeout(function() {
        document.getElementsByClassName('scroll-content')[0].style.height = window.innerHeight-90+"px";
    }, 1000);
  }

  // set up sponsor modal
  $scope.sponsorModalTimeout = 8000;
  if($scope.hasSponsor && !$scope.$storage.suppressSponsorModal) {
    $ionicModal.fromTemplateUrl('templates/modal-tour-sponsor.html', {
      scope: $scope,
      animation: 'slide-in-up'
    }).then(function(modal) {
      $scope.sponsorModal = modal;
      $scope.sponsorModal.show();

      // auto-close
      $timeout(function() {
        $scope.sponsorModal.hide();
      }, $scope.sponsorModalTimeout);
    });
  }

  $scope.closeSponsorModal = function() {
    $scope.sponsorModal.hide();
  };

  // reset 'suppress sponsor modal' state
  $scope.$storage.suppressSponsorModal = false;

  // load imgcache for this tour
  TraipseData.cacheTourLocations($stateParams.tourId);

  mixpanel.track("tour details view shown", {tour: $scope.tour});

  $scope.tourBonus = idFilter($scope.$storage.traipseData.challenges, $scope.tour.challenge);

  if ($scope.tour.locations) {
    $scope.locations = orderedLocationsFilter($scope.tour.locations, $localStorage);
    //console.log($scope.locations);
  }
  else {
    $scope.locations = {};
  }

  $timeout(function(){
    // if on a new tour, start from lat/lng of first stop and store it for later use
    if($scope.$storage.currentTourId != $scope.tour.id) {
      // check and make sure there's really a location...otherwise don't move the map
      if(typeof $scope.locations[0] != 'undefined') { 
        var loc = $scope.locations[0];
        $scope.map.center.latitude = loc.lat;
        $scope.map.center.longitude = loc.lng;
      } else {
        console.log('NO locations found for tour! '+$scope.tour.id);
      }

      // save current map position and tour ID
      var map = $scope.map.control.getGMap();
      var pos = map.getCenter();
      $scope.$storage.currentLat = pos.lat();
      $scope.$storage.currentLng = pos.lng();
      $scope.$storage.currentZoom = map.getZoom();
      $scope.$storage.currentTourId = $scope.tour.id;
    } else {
      // restore previous map position
      $scope.map.center.latitude = $scope.$storage.currentLat;
      $scope.map.center.longitude = $scope.$storage.currentLng;
      $scope.map.zoom = $scope.$storage.currentZoom;
    }

    // add the current position marker
    $scope.addGeoMarker();

    // add map movement listeners
    $scope.map.control.getGMap().addListener('center_changed', function() {
      var map = $scope.map.control.getGMap();
      var pos = map.getCenter();
      $scope.$storage.currentLat = pos.lat();
      $scope.$storage.currentLng = pos.lng();
      //console.log("new TOUR map center: "+pos.toString());
    });
    $scope.map.control.getGMap().addListener('zoom_changed', function() {
      var map = $scope.map.control.getGMap();
      var zoom = map.getZoom();
      $scope.$storage.currentZoom = zoom;
      //console.log("new TOUR map zoom: "+zoom);
    });
  }, 500);

  $scope.addGeoMarker = function() {
      function startGeoMarker() {
        var realMap = $scope.map.control.getGMap();
        $scope.myGeoMarker = null;
        $scope.myGeoMarker = new GeolocationMarker(realMap);
        $scope.myGeoMarker.setCircleOptions({
          visible:false
        });
      }

      // load the current-position geomarker library - needs to be done here because it'll break
      // if gmaps JS isn't loaded...
      if(typeof GeolocationMarker != 'function' && typeof GeolocationMarker != 'object') {
        var script = document.createElement('script');
        script.src = 'lib/geolocation-marker.js';
        script.type = 'text/javascript';
        script.onload = startGeoMarker;
        document.getElementsByTagName('head')[0].appendChild(script);
      } else {
        startGeoMarker();
      }
  };

  // --------------------------------------------------------------------------

  // function to get user's points for the tour
  var calculateTourPoints = function() {
    var tourChallengeId = [$scope.tour.challenge]; // bonus question id
    var tourChallengeIds = []; // tour's location's challenges
    var tourHintIds = []; // tour's location's challenge's hints

    // go through each tour location and add the location's challenge to the tourChallengeIds array
    for (var i = 0; i < $scope.locations.length; i++){
      tourChallengeIds = _.union(tourChallengeIds, $scope.locations[i].challenges);
    }
    // get challenges that are in the above array
    var tourChallenges = idsFilter($scope.$storage.traipseData.challenges, tourChallengeIds);
    // go through each challenge and get the challenge's hints
    for (var i = 0; i < tourChallenges.length; i++) {
      for (var j = 0; j < tourChallenges[i].hints.length; j++){
        var hint = idFilter($scope.$storage.traipseData.hints, tourChallenges[i].hints[j]);
        if (!hint.bonus) {
          tourHintIds.push(hint.id);
        }
      }
    }

    // get intersection of the current user's completed items and the tour's
    var usedTourChallengeId = _.intersection(tourChallengeId, $scope.$storage.myData.challenges);
    var usedTourChallengeIds = _.intersection(tourChallengeIds, $scope.$storage.myData.challenges);
    var usedTourHintIds = _.intersection(tourHintIds, $scope.$storage.myData.hints);

    // calculate points
    var points = 0;

    for (var i = 0; i < usedTourChallengeId.length; i++) {
      points = points + 25;
    }
    for (var i = 0; i < usedTourChallengeIds.length; i++) {
      var challenge = idFilter($scope.$storage.traipseData.challenges, usedTourChallengeIds[i]);
      if (challenge.difficulty) {
        points = points + (2 * challenge.difficulty);
      }
      else {
        var location = idFilter($scope.$storage.traipseData.locations, challenge.location_id);
        points = points + (2 * location.difficulty);
      }
    }
    for (var i = 0; i < usedTourHintIds.length; i++) {
      points = points - 2;
    }
    return points;
  };

  // force refresh of points when loading the view
  $scope.$on('$ionicView.enter', function(){
    $scope.tourPoints = calculateTourPoints();
  });

  // --------------------------------------------------------------------------

  $scope.bonusHints = [];
  
  //console.log($scope.tour);
  //console.log(idFilter($scope.$storage.traipseData.challenges, $scope.tour.challenge));
  //angular 

  angular.forEach(idFilter($scope.$storage.traipseData.challenges, $scope.tour.challenge).hints, function(value, key) {
    $scope.bonusHints.push(idFilter($scope.$storage.traipseData.hints, value));
  });

  //console.log($scope.bonusHints);

  $scope.completedCount = 0;
  angular.forEach($scope.locations, function(value, key) {
    $scope.completedCount += _.intersection($scope.$storage.myData.challenges, value.challenges).length
  });
  //console.log($scope.completedCount);
  

  // populate bonusHints with the tour's bonus question hints
  // go through each of the tour's locations
  // if($scope.tour.locations){
  //   for (var i = 0; i < $scope.tour.locations.length; i++) {
  //     // for a given location, go through each of the challenges if any
  //     var location = idFilter($scope.$storage.traipseData.locations, $scope.tour.locations[i]);
  //     if (location.challenges) {
  //       for (var j = 0; j < location.challenges.length; j++) {
  //         // for a given challenge, go through each of the hints if any
  //         var locationChallenge = idFilter($scope.$storage.traipseData.challenges, location.challenges[j]);
  //         if (locationChallenge.hints) {
  //           for (var k = 0; k < locationChallenge.hints.length; k++) {
  //             var locationChallengeHint = idFilter($scope.$storage.traipseData.hints, locationChallenge.hints[k]);
  //             // push to bonusHints if it is a bonus hint
  //             if (locationChallengeHint.bonus) {
  //               $scope.bonusHints.push(locationChallengeHint.id);
  //             }
  //           }
  //         }
  //       }
  //     }
  //   }
  // }

  // --------------------------------------------------------------------------

  $scope.showBonusHint = function(hintId) {
    MyData.addBonusHint(hintId).then(function(res) {
      mixpanel.track("tour bonus hint shown", {hint: hintId});
    });
  };

  $scope.goToLocation = function(location) {
    $scope.$storage.suppressSponsorModal = true;
    $state.go('location', {locationId: location.id, tourId: $stateParams.tourId});
    mixpanel.track("tour details view -> location view", {tour: $scope.tour, location: location});
  };

  $scope.goToMarkerLocation = function(instance, event, data) {
    $scope.$storage.suppressSponsorModal = true;
    $state.go('location', {locationId: data.id, tourId: $stateParams.tourId});
    mixpanel.track("tour details view -> location view via marker", {tour: $scope.tour, location: data});
  };

  $scope.bonusData = {};

  // --------------------------------------------------------------------------

  $ionicModal.fromTemplateUrl('templates/tour-detail-bonus-modal.html', {
    scope: $scope,
    animation: 'slide-in-up'
  }).then(function(modal) {
    $scope.modal = modal;
  });
  $scope.openModal = function() {
    mixpanel.track("tour challenge shown", {tour: $scope.tour});
    if (_.indexOf($scope.$storage.myData.challenges, $scope.tour.challenge) < 0) {
      $scope.modal.show();
    }
    else {
      if ($scope.tourBonus.success_text) {
        $scope.showAlert('Bonus Complete', $scope.tourBonus.success_text);
      }
      else {
        $scope.showAlert('Bonus Complete', 'Yessss! You\'ve done it! For completing the bonus puzzle, you’ve gained 25 more points for your score on this Traipse. To maximize your score, and make sure you didn\'t miss any great stops, try to visit all the stops and complete each puzzle.');
      }
    }
  };
  $scope.closeModal = function() {
    $scope.modal.hide();
  };

  // --------------------------------------------------------------------------

  //Cleanup the modal when we're done with it!
  $scope.$on('$destroy', function() {
    $scope.modal.remove();
    if($scope.sponsorModal) {
      $scope.sponsorModal.remove();
    }
  });

  // --------------------------------------------------------------------------

  $scope.submitBonus = function() {
    if ($scope.bonusData.submission == '') {
      // do nothing, empty submission so probably an accidental click
      console.log('do nothing, submission empty');
    }
    else {
      $scope.bonusData.submission = $scope.bonusData.submission.toLowerCase();

      console.log('submit bonus submission to the server');
      console.log($scope.bonusData.submission);

      MyData.submitAnswer($scope.bonusData.submission, {id: $scope.tour.challenge}).then(function(res){
        // if correct
        if ($scope.tourBonus.solutions.indexOf($scope.bonusData.submission) > -1) {
          MyData.addChallenge($scope.tour.challenge).then(function(res) {
            // track if a bonus was answered correctly
            mixpanel.track("bonus answered correctly", {submission: $scope.bonusData.submission});
          });

          if ($scope.tourBonus.success_text) {
            $scope.showAlert('Bonus Complete', $scope.tourBonus.success_text);
          }
          else {
            $scope.showAlert('Bonus Complete', 'Yessss! You\'ve done it! For completing the bonus puzzle, you’ve gained 25 more points for your score on this Traipse. To maximize your score, and make sure you didn\'t miss any great stops, try to visit all the stops and complete each puzzle.');
          }
          // add points
          MyData.addPoints(25);
          $scope.tourPoints = calculateTourPoints();

          $scope.modal.hide();
          $scope.bonusData.submission = '';
        }
        else {
          // track if a bonus was answered incorrectly
          mixpanel.track("bonus answered incorrectly", {submission: $scope.bonusData.submission});

          $scope.bonusData.submission = '';
          $scope.showAlert('Try Again', 'That\'s not the answer we\'re looking for. Try completing more stops on this Traipse to get more clues to the bonus puzzle.');
        }
      });
      
    }
  };

  // --------------------------------------------------------------------------
  $scope.markerOptions = function(marker){
    var options = {
      labelContent: marker.name,
      labelClass: 'labelledMarker'
    };

    // check if completed or not
    if ($scope.$storage.myData.challenges && marker.challenges && _.intersection($scope.$storage.myData.challenges, marker.challenges).length == marker.challenges.length){
      options.icon = { url: 'img/location-complete.png', scaledSize: new google.maps.Size(35, 54) };
    }
    else {
      options.icon = { url: 'img/location-incomplete.png', scaledSize: new google.maps.Size(35, 54) };
    }

    return options;
  };
  // --------------------------------------------------------------------------

  $scope.swapView = function(){
    if ($scope.$storage.showTourMap) {
      $scope.$storage.showTourMap = false;
      mixpanel.track("browse switched to list view");
    }
    else {
      $scope.$storage.showTourMap = true;
      mixpanel.track("browse switched to map view");
      $timeout(function() {
        $scope.map.control.refresh();
        console.log("called map refresh");
      }, 100);
    }
  };

  // --------------------------------------------------------------------------

});

}());
